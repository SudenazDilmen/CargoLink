// Yalnız yerel geliştirme veritabanı. npx tsx tests/basvuru.local.mjs
import 'dotenv/config';
import express from 'express';
import jwt from 'jsonwebtoken';
import assert from 'node:assert/strict';
import {randomUUID,randomInt} from 'node:crypto';
import db from '../src/config/db.ts';
import auth from '../src/routes/authRoutes.ts';
import filo from '../src/routes/filo.ts';
import profil from '../src/routes/profilRoutes.ts';
import {gun} from '../src/services/filo.ts';
import {tasimaGecmisi} from '../src/services/tasimaGecmisi.ts';
import {takipKaydet} from '../src/services/yukTakibi.ts';
import {ProfilService} from '../src/services/profilService.ts';

const url=new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');
assert.equal(url.pathname,'/cargolink_db');
const server=express().use(express.json()).use('/auth',auth).use('/filo',filo).use('/profil',profil).listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const ids=[];
const user=rol=>({rol,email:randomUUID()+'@example.invalid',telefon:'05'+randomInt(100000000,999999999),sifre:randomUUID(),ad:'Yerel',soyad:'Test'});
async function call(path,status,body,token,method=body?'POST':'GET'){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/'+path,{method,
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  assert.equal(r.status,status,path+' '+r.status);
  return r.json();
}
try {
  const i=user('isveren'),t=user('tasiyici');
  const plaka=randomUUID().slice(0,8).toUpperCase();
  const basvuru={kapsam:'yurtici',tip:'bireysel',faaliyet:'genel',araclar:[{plaka,sahiplik:'ozmal',tur:'Tir',aracBarkod:'BARCODE-ARAC'}]};
  await call('auth/register',400,{...t,rol:'admin'});
  await call('auth/register',400,t);
  const owner=await call('auth/register',201,i);
  ids.push(owner.veri.id);
  const token=(await call('auth/login',200,i)).veri.token;
  const pending=await call('auth/register',202,{...t,aktif:true,durum:'dogrulandi',basvuru});
  const k=await db.kullanici.findUniqueOrThrow({where:{email:t.email}});
  ids.push(k.id);
  assert.equal(k.aktif,false);
  assert.equal(pending.veri.durum,'eksik_belge');
  assert.ok(!JSON.stringify(pending).includes('BARCODE'));
  await call('auth/login',403,t);
  await call('auth/basvuru',400,{...t,sifre:'yanlis',basvuru},null,'PUT');
  const update=await call('auth/basvuru',202,{...t,basvuru:{...basvuru,faaliyetBarkod:'TEST-A',kisiBarkod:'TEST-B',durum:'dogrulandi'}},null,'PUT');
  assert.equal(update.veri.durum,'erisim_yok');
  assert.ok(!update.veri.token);
  await call('auth/login',403,t);
  // Eski aktif bayrağı ve önceden verilmiş oturum, doğrulamanın yerini tutamaz.
  await db.kullanici.update({where:{id:k.id},data:{aktif:true}});
  const eski=jwt.sign({id:k.id,rol:'tasiyici'},process.env.JWT_SECRET,{expiresIn:60});
  await db.sirket.create({data:{id:k.id,ad:'Yerel',tanitim:'Test',belgeler:[],araclar:{create:{
    plaka,tur:'Tir',ton:20,sehir:'Bursa',ozellik:'Test',fotograflar:[]
  }}}});
  await call('auth/login',403,t);
  await call('profil',401,undefined,eski,'GET');
  await call('profil',401,{ad:'Deneme',soyad:'Yetkisiz',telefon:t.telefon},eski,'PUT');
  // Yalnızca bu testin geçici hesapları. Taşıyıcıya oturum veya onay verilmez.
  for(const hesap of [i,t]){
    const isveren=hesap===i;
    const id=isveren?owner.veri.id:k.id;
    const yeni={ad:'  Ada  ',soyad:' Yılmaz ',telefon:hesap.telefon.slice(0,4)+' '+hesap.telefon.slice(4),
      email:'degisti@example.invalid',rol:'admin',aktif:true,onaylandi:true,sirket:{ad:'Değişti'}};
    for(const [bozuk,status] of [[{ad:' '},400],[{soyad:'X'.repeat(51)},400],[{telefon:'123'},400],
        [{telefon:isveren?t.telefon:i.telefon},409]]){
      if(isveren) await call('profil',status,{...yeni,...bozuk},token,'PUT');
      else await assert.rejects(ProfilService.guncelle(id,{...yeni,...bozuk}),e=>e.status===status);
    }
    assert.equal((await ProfilService.getir(id)).ad,hesap.ad);
    const kayit=isveren?(await call('profil',200,yeni,token,'PUT')).veri:await ProfilService.guncelle(id,yeni);
    assert.equal(kayit.ad,'Ada');
    assert.equal(kayit.soyad,'Yılmaz');
    assert.equal(kayit.telefon,hesap.telefon);
    assert.equal(kayit.email,hesap.email);
    assert.equal(kayit.rol,hesap.rol);
    assert.deepEqual(kayit.sirket,isveren?null:{ad:'Yerel',aracSayisi:1});
    assert.deepEqual(await ProfilService.getir(id),kayit);
  }
  await call('auth/login',403,t);
  console.log('Profil doğrulama, kaydetme, değiştirilemeyen alanlar ve taşıyıcı erişim koruması geçti.');
  await call('filo/sirket',401,{},eski,'PUT');
  await call('filo/gorusme',401,undefined,eski,'GET');
  await call('filo/gecmis',401,undefined,eski,'GET');
  await call('filo/gecmis',403,undefined,token,'GET');
  // Geçici verilerin tümünü işlem sonunda geri al. Hesaba doğrulama verme.
  const rollback=new Error('test rollback');
  try {
    await db.$transaction(async tx=>{
      const rota={isveren:owner.veri.id,tasiyici:k.id,plaka,cikis:'Bursa',varis:'Konya',
        tur:'Tir',ton:5,bas:'2021-01-01',son:'2021-01-02',yuk:'Test'};
      await tx.gorusme.createMany({data:[
        ...['acik','kapali','anlasma','teslim'].map(durum=>({...rota,durum})),
        {...rota,tasiyici:randomUUID(),durum:'teslim'}
      ]});
      for(const durum of ['tamamlandi','iptal','eslesme']){
        await tx.ilan.create({data:{durum,isveren_id:owner.veri.id,baslik:'Test',aciklama:'Test',
          cikis_sehri:'Bursa',varis_sehri:'Konya',tonaj:5,yuk_turu:'Test',
          yukleme_tarihi:new Date(),teslim_tarihi:new Date(),
          is_gecmisi:{create:{kullanici_id:k.id,kazanc_bedel:1000}}}});
      }
      const rows=await tasimaGecmisi(tx,k.id);
      assert.deepEqual(rows.map(r=>r.durum).sort(),['tamamlandi','teslim']);
      assert.ok(!JSON.stringify(rows).includes(owner.veri.id));
      const anlasma=await tx.gorusme.findFirstOrThrow({where:{tasiyici:k.id,durum:'anlasma'}});
      const firma={rol:'tasiyici',id:k.id};
      const sahip={rol:'isveren',id:owner.veri.id};
      await assert.rejects(takipKaydet(tx,anlasma,sahip,'yukleme',''),/taşıyıcı/);
      await assert.rejects(takipKaydet(tx,anlasma,{...sahip,id:randomUUID()},null,'test'),/bulunamadı/);
      for(const tip of ['yukleme','yukleme','gecikme','yolda','teslim_bildirimi'])
        await takipKaydet(tx,anlasma,firma,tip,'30 dakika gecikme');
      await takipKaydet(tx,anlasma,sahip,null,'Teşekkürler');
      const mesajlar=await tx.mesaj.findMany({where:{gorusme_id:anlasma.id}});
      assert.equal(mesajlar.length,5);
      assert.equal(mesajlar.filter(m=>m.alici_id===sahip.id).length,4);
      assert.ok(mesajlar.every(m=>m.gonderim_tarihi && !m.ilan_id));
      assert.deepEqual(await tx.gorusme.findUnique({where:{id:anlasma.id}}),anlasma);
      assert.equal((await tasimaGecmisi(tx,k.id)).length,2);
      throw rollback;
    });
  } catch(err){if(err!==rollback) throw err}
  assert.deepEqual(await tasimaGecmisi(db,k.id),[]);
  await call('filo/gorusme/'+randomUUID()+'/mesajlar',404,undefined,token);
  assert.ok(!(await call('filo/sirketler',200,undefined,token)).some(s=>s.id===k.id));
  await call('filo/gorusme',400,{plaka,sahip:k.id,cikis:'Bursa',varis:'Konya',tur:'Tir',bas:gun(),son:gun(),yuk:'Deneme',ton:10},token);
  console.log('Yerel başvuru, oturum, görünürlük ve doğrudan talep kontrolleri geçti.');
} finally {
  server.close();
  await db.$transaction([db.gorusme.deleteMany({where:{tasiyici:{in:ids}}}),db.filoArac.deleteMany({where:{sahip:{in:ids}}}),
    db.sirket.deleteMany({where:{id:{in:ids}}}),db.kullanici.deleteMany({where:{id:{in:ids}}})]);
  await db.$disconnect();
}

