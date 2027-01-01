import { dogrulanmisTasiyici } from '../services/basvuru.js';
import { json, Router, type ErrorRequestHandler, type RequestHandler } from 'express';
import { AracTuru, Prisma, type FiloArac } from '@prisma/client';
import db from '../config/db.js';
import { AuthMiddleware as auth, type GecisliIstek } from '../middlewares/authMiddleware.js';
import { SEHIRLER, sehirBul } from '../utils/sehirler.js';
import { gun, plaka, uygunGun } from '../services/filo.js';
import { HttpError } from '../utils/httpError.js';
import { yukFotografi } from '../services/yukFotografi.js';
import { tasimaGecmisi } from '../services/tasimaGecmisi.js';
import { testKaydet, testKilidi } from '../services/testHavuzu.js';
import { MesajService } from '../services/mesajService.js';

const patron = auth.rolKontrol('isveren');
const firma = auth.rolKontrol('tasiyici');
const turler = Object.values(AracTuru);
function kontrol(ok:unknown, mesaj='Bilgileri kontrol edin.', status=400): asserts ok {
  if (!ok) throw new HttpError(status, mesaj);
}
function metin(x:unknown, max=500) {
  kontrol(typeof x==='string' && x.trim() && x.length<=max);
  return x.trim();
}
function sehir(x:unknown) {
  const s = sehirBul(metin(x));
  kontrol(s,'Geçerli bir şehir seçin.');
  return s.ad;
}
function dosya(x:unknown, belge=false) {
  const s=metin(x, 4200000);
  kontrol(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(s) ||
    (belge && /^data:application\/pdf;base64,JVBER[a-zA-Z0-9+/]+=*$/.test(s)), 'Dosya biçimi desteklenmiyor.');
  return s;
}
function arac(x:any) {
  const p=plaka(metin(x?.plaka,16));
  kontrol(/^[A-Z0-9]{5,12}$/.test(p),'Plakayı kontrol edin.');
  kontrol(turler.includes(x.tur) && Number(x.ton)>0 && Number(x.ton)<=100);
  kontrol(Array.isArray(x.fotograflar));
  return {plaka:p,tur:x.tur as AracTuru,ton:Number(x.ton),sehir:sehir(x.sehir),
    ozellik:metin(x.ozellik),fotograflar:x.fotograflar.map((f:unknown)=>dosya(f)) as string[]};
}
function arama(x:any) {
  const bas=metin(x?.bas,10), son=metin(x.son,10);
  for(const d of [bas,son]) kontrol(/^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().startsWith(d),'Geçersiz tarih.');
  kontrol(bas>=gun() && son>=bas,'Tarih aralığını kontrol edin.');
  kontrol(turler.includes(x.tur) && Number(x.ton)>0 && Number(x.ton)<=100);
  return {cikis:sehir(x.cikis),varis:sehir(x.varis),bas,son,tur:x.tur as AracTuru,ton:Number(x.ton),yuk:metin(x.yuk)};
}

type Tx=Prisma.TransactionClient;
async function takvim(tx:Tx) {
  const eski=await tx.anlasma.findMany({
    where:{ilan:{durum:{in:['eslesme','tamamlandi']}},teklif:{durum:'kabul_edildi'}},
    select:{ilan:{select:{cikis_sehri:true,varis_sehri:true,yukleme_tarihi:true,teslim_tarihi:true}},
      teklif:{select:{tasiyici_id:true,tasiyici:{select:{tasiyici_profil:{select:{plaka:true}}}}}}}
  });
  const yeni=await tx.gorusme.findMany({where:{durum:{in:['anlasma','teslim']}},
    select:{tasiyici:true,plaka:true,cikis:true,varis:true,bas:true,son:true}});
  const isler=[...yeni,...eski.map(({ilan,teklif})=>({
    tasiyici:teklif.tasiyici_id,plaka:plaka(teklif.tasiyici.tasiyici_profil?.plaka||''),
    cikis:ilan.cikis_sehri,varis:ilan.varis_sehri,bas:gun(ilan.yukleme_tarihi),son:gun(ilan.teslim_tarihi)
  }))];
  return (a:Omit<FiloArac,'fotograflar'>,q:ReturnType<typeof arama>)=>{
    const ilk=uygunGun(a,q,isler.filter(i=>i.tasiyici===a.sahip && i.plaka===a.plaka));
    return ilk && a.tur===q.tur && a.ton>=q.ton ? ilk : null;
  };
}
// Kimlik ve görünürlük politikası sunucu kurulurken bağlanır. İstekten seçilemez.
export function filoRouter(kimlik:RequestHandler, tasiyiciKosulu:Prisma.KullaniciWhereInput) {
const router = Router();
router.use(kimlik,auth.rolKontrol('tasiyici','isveren'));
router.use(json({limit:'32mb'}));
router.get('/secenekler',(_,res)=>{res.json({sehirler:SEHIRLER.map(s=>s.ad),turler,bugun:gun()})});
router.get('/sirket',firma,async(req:GecisliIstek,res)=>{
  const id=req.kullanici!.id;
  const s=await db.sirket.findUnique({where:{id},include:{araclar:{orderBy:{plaka:'asc'}}}});
  const p=await db.tasiyiciProfil.findUnique({where:{kullanici_id:id}});
  res.json(s ?? {ad:'',tanitim:'',belgeler:[],araclar:p?[{plaka:p.plaka,tur:p.arac_turu,ton:Number(p.kapasite_ton),sehir:'',ozellik:'',fotograflar:[]}]:[]});
});
router.put('/sirket',firma,async(req:GecisliIstek,res)=>{
  const id=req.kullanici!.id;
  const x=req.body;
  kontrol(Array.isArray(x?.araclar) && x.araclar.length && Array.isArray(x.belgeler));
  const data={ad:metin(x.ad,120),tanitim:metin(x.tanitim,2000),
    belgeler:x.belgeler.map((b:any)=>({ad:metin(b?.ad),veri:dosya(b.veri,true)}))};
  const filo:ReturnType<typeof arac>[]=x.araclar.map(arac);
  await db.$transaction(async tx=>{
    const eski=await tx.filoArac.findMany({where:{sahip:id}});
    const aktif=await tx.gorusme.findMany({where:{tasiyici:id,durum:'anlasma'}});
    kontrol(aktif.every(g=>filo.some(a=>a.plaka===g.plaka && a.tur===g.tur && a.ton>=g.ton)),
      'Anlaşmalı araç teslimata kadar korunmalıdır.');
    await tx.sirket.upsert({where:{id},create:{id,...data},update:data});
    await tx.filoArac.deleteMany({where:{sahip:id}});
    await tx.filoArac.createMany({data:filo.map(a=>({...a,sahip:id,
      konumTarihi:eski.find(e=>e.plaka===a.plaka && e.sehir===a.sehir)?.konumTarihi ?? new Date()}))});
  },{isolationLevel:'Serializable'});
  res.json({ok:true});
});
router.get('/sirketler',patron,async(req,res)=>{
  const q=Object.keys(req.query).length?arama(req.query):null;
  const uygun=q ? await takvim(db) : null;
  const eski=await db.degerlendirme.findMany({where:{degerlendiren:{rol:'isveren'}},select:{degerlendirilen_id:true,puan:true}});
  const yeni=await db.gorusme.findMany({where:{puan:{not:null}},select:{tasiyici:true,puan:true}});
  const aktif=await db.kullanici.findMany({where:tasiyiciKosulu,select:{id:true}});
  const liste=await db.sirket.findMany({where:{id:{in:aktif.map(k=>k.id)}},select:{id:true,ad:true,tanitim:true,araclar:{select:{plaka:true,sahip:true,tur:true,ton:true,konumTarihi:true,sehir:true,ozellik:true}}}});
  const sirketler=liste.map(s=>{
    const puanlar=[...eski.filter(p=>p.degerlendirilen_id===s.id).map(p=>p.puan),
      ...yeni.filter(p=>p.tasiyici===s.id).map(p=>p.puan!)];
    const araclar=s.araclar.map(a=>({...a,ilk:q && uygun?uygun(a,q):null})).filter(a=>!q||a.ilk);
    return {...s,adet:s.araclar.length,araclar,oy:puanlar.length,puan:puanlar.reduce((n,p)=>n+p,0)/(puanlar.length||1)};
  }).filter(s=>s.araclar.length).sort((a,b)=>b.puan-a.puan||b.oy-a.oy);
  const plakalar=sirketler.flatMap(s=>s.araclar.map(a=>a.plaka));
  const medya=await db.filoArac.findMany({where:{plaka:{in:plakalar}},select:{plaka:true,sahip:true,fotograflar:true}});
  const fotograflar=new Map(medya.map(a=>[a.sahip+a.plaka,a.fotograflar]));
  res.json(sirketler.map(s=>({...s,araclar:s.araclar.map(a=>({...a,fotograflar:fotograflar.get(s.id+a.plaka)??[]}))})));
});

router.post('/gorusme',patron,async(req:GecisliIstek,res)=>{
  const q=arama(req.body);
  const aciklama=req.body.aciklama;
  kontrol(aciklama==null || (typeof aciklama==='string' && aciklama.length<=300),'Açıklama en fazla 300 karakter olabilir.');
  const foto=yukFotografi(req.body.yukFotografi);
  const a=await db.filoArac.findUnique({where:{plaka:metin(req.body.plaka)}});
  kontrol(a && a.sahip===req.body.sahip && await db.kullanici.count({where:{AND:[tasiyiciKosulu,{id:a.sahip}]}}),'Seçilen araç kullanılamıyor.');
  kontrol((await takvim(db))(a,q)===q.bas,'Araç bu çıkış ili, gidiş tarihi, araç türü veya tonaj için uygun değil.');
  const talep=await db.gorusme.create({data:{...q,aciklama:aciklama?.trim()||null,sabitGidis:true,
    yukFotografi:foto,isveren:req.kullanici!.id,tasiyici:a.sahip,plaka:a.plaka},select:{id:true}});
  res.json({ok:true,id:talep.id});
});
router.get('/gecmis',firma,async(req:GecisliIstek,res)=>{
  res.json(await tasimaGecmisi(db, req.kullanici!.id));
});
router.get('/gorusme',async(req:GecisliIstek,res)=>{
  const {id,rol}=req.kullanici!;
  const izinli=rol==='isveren'?await db.kullanici.findMany({where:tasiyiciKosulu,select:{id:true}}):[];
  const rows=await db.gorusme.findMany({where:rol==='isveren'?{isveren:id,tasiyici:{in:izinli.map(k=>k.id)}}:{tasiyici:id},orderBy:{tarih:'desc'}});
  const adlar=await db.sirket.findMany({where:{id:{in:rows.map(g=>g.tasiyici)}},select:{id:true,ad:true}});
  res.json(rows.map(({isveren,...g})=>({...g,ad:adlar.find(s=>s.id===g.tasiyici)?.ad})));
});
router.get('/gorusme/:id/mesajlar',async(req:GecisliIstek,res)=>{
  res.json(await MesajService.gorusmeMesajlari(String(req.params.id),req.kullanici!,tasiyiciKosulu));
});
router.post('/gorusme/:id/mesajlar',async(req:GecisliIstek,res)=>{
  await MesajService.gorusmeGonder(String(req.params.id),req.kullanici!,req.body?.takip,req.body?.mesaj_metni,tasiyiciKosulu);
  res.json({ok:true});
});
router.patch('/gorusme/:id',async(req:GecisliIstek,res)=>{
  const {id,rol}=req.kullanici!;
  const {islem,deger,sira}=req.body||{};
  const teslimVeyaTest=islem==='teslim'||islem==='test_baslat';
  const gorusmeId=String(req.params.id);
  await db.$transaction(async tx=>{
    if(teslimVeyaTest) await testKilidi(tx,gorusmeId,{id,rol});
    const g=await tx.gorusme.findUnique({where:{id:gorusmeId}});
    kontrol(g && (rol==='isveren'?g.isveren:g.tasiyici)===id,'Görüşme bulunamadı.',404);
    kontrol(await tx.kullanici.count({where:{AND:[tasiyiciKosulu,{id:g.tasiyici}]}}),'Görüşme kullanılamıyor.',403);
    const fiyatlar=g.fiyatlar as {rol:string,fiyat:number}[];
    const son=fiyatlar.at(-1);
    kontrol(sira===fiyatlar.length,'Görüşme değişti. Yenileyin.',409);
    if(teslimVeyaTest){
      await testKaydet(tx,g,{id,rol},{islem,deger});
      return;
    }
    const data:Prisma.GorusmeUpdateInput={};
    if(islem==='puan'){
      kontrol(rol==='isveren' && g.durum==='teslim' && !g.puan && Number.isInteger(deger) && deger>=1 && deger<=5);
      data.puan=deger;
    } else {
      kontrol(g.durum==='acik');
      if(islem==='kapat') data.durum='kapali';
      else {
        kontrol((son?son.rol!==rol:rol==='tasiyici') && (g.sabitGidis?g.bas:g.son)>=gun(),'Yanıt sırası sizde değil veya süre doldu.');
        if(islem==='fiyat'){
          kontrol(typeof deger==='number' && deger>0 && /^\d{1,10}(\.\d{1,2})?$/.test(String(deger)));
          data.fiyatlar=[...fiyatlar,{rol,fiyat:deger}];
        } else {
          kontrol(islem==='kabul' && son);
          const a=await tx.filoArac.findUnique({where:{plaka:g.plaka}});
          const ilk=a && a.sahip===g.tasiyici && (await takvim(tx))(a,{...g,bas:g.bas<gun()?gun():g.bas});
          kontrol(ilk && (!g.sabitGidis || ilk===g.bas),'Araç artık uygun değil.',409);
          data.bas=ilk;
          data.durum='anlasma';
        }
      }
    }
    await tx.gorusme.update({where:{id:g.id},data});
  },{isolationLevel:teslimVeyaTest?'ReadCommitted':'Serializable'});
  res.json({ok:true});
});
const hatalar:ErrorRequestHandler=(err,req,res,next)=>{
  if(err instanceof HttpError) res.status(err.status).json({mesaj:err.message});
  else if(err.status===413) res.status(413).json({mesaj:"Dosyaların toplam boyutunu 23 MB altında tutun."});
  else if(err.code==='P2002') res.status(409).json({mesaj:'Bu plaka zaten kayıtlı.'});
  else if(err.code==='P2034') res.status(409).json({mesaj:'Kayıt değişti. Yenileyin.'});
  else res.status(500).json({mesaj:'İşlem gerçekleştirilemedi.'});
};
router.use(hatalar);
return router;
}

export default filoRouter(auth.tokenDogrula,dogrulanmisTasiyici);
