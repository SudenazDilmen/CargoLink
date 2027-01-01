import { createCipheriv, randomBytes } from 'node:crypto';
import { AracTuru, type Prisma, type BasvuruDurumu } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';

export const dogrulanmisTasiyici = {
  rol: 'tasiyici', aktif: true,
  basvuru: { is: { kapsam: 'yurtici', durum: 'dogrulandi', dogrulamaTarihi: { not: null }, eksikler: { isEmpty: true } } }
} satisfies Prisma.KullaniciWhereInput;

// Başvuru için olası kanıt kategorileri. Resmî belge zorunluluğu veya kanal garantisi vermez.
export const secenekler = {
  faaliyetler: { genel:'Genel yük', ev:'Ev ve büro eşyası', tehlikeli:'Tehlikeli madde' },
  turler: Object.values(AracTuru),
  belgeler: {
    bireysel: 'Sürücü mesleki yeterlilik belgesi',
    sirket: 'Şirketi temsil yetkisi belgesi',
    genel: 'Yük taşıma faaliyet yetkisi belgesi',
    ev: 'Ev ve büro eşyası taşıma faaliyet yetkisi belgesi',
    tehlikeli: 'Tehlikeli madde taşımaya ilişkin faaliyet belgesi',
    arac: 'Araç ile taşıma yetkisi ilişkisini gösteren belge',
    kiralik: 'Araç kullanım hakkı belgesi',
  }
};

export const mesajlar:Record<BasvuruDurumu,string> = {
  eksik_belge:'Eksik belge var. Otomatik doğrulama erişimi de yok. Hesabınız aktif değil.',
  erisim_yok:'Başvuru beklemede. Yetkili e-Devlet doğrulama erişimi yok. Belgeler kontrol edilmedi, hesap aktif değil.',
  beklemede:'Doğrulama beklemede. Hesabınız aktif değil.',
  hata:'Belge doğrulaması tamamlanamadı. Hesabınız aktif değil.',
  dogrulandi:'Doğrulama tamamlandı.'
};

function koru(veri: unknown, id:string) {
  const key=process.env.BASVURU_ANAHTARI;
  if (!key || !/^[0-9a-f]{64}$/i.test(key)) throw new HttpError(503,'Özel başvuru kaydı kullanılamıyor. Bilgiler kaydedilmedi.');
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',Buffer.from(key,'hex'),iv);
  cipher.setAAD(Buffer.from(id));
  const data=Buffer.concat([cipher.update(JSON.stringify(veri),'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64');
}

function alan(x:unknown, max=100) {
  if(typeof x!=='string'||!x.trim()||x.length>max) throw new HttpError(400,'Başvuru bilgileri eksik veya geçersiz.');
  return x.trim();
}

export function basvuruHazirla(x:any, id:string) {
  if(x?.kapsam!=='yurtici') throw new HttpError(400,'Yalnızca yurt içi başvurular alınmaktadır.');
  const {tip,faaliyet,araclar}=x;
  if((tip!=='bireysel' && tip!=='sirket') || typeof faaliyet!=='string' ||
      !Object.hasOwn(secenekler.faaliyetler,faaliyet)) throw new HttpError(400,'Başvuru türü ve faaliyet seçin.');
  if(!Array.isArray(araclar)||!araclar.length||araclar.length>1000||(tip==='bireysel'&&araclar.length!==1))
    throw new HttpError(400,'Araç sayısı başvuru türüne uygun değil.');
  const eksikler:string[]=[];
  function barkod(v:unknown, etiket:string) {
    if(v==null||v===''){ eksikler.push(etiket); return null; }
    const s=alan(v,128);
    if(!/^[A-Za-z0-9._/-]+$/.test(s)) throw new HttpError(400,etiket+' için yalnızca barkod numarasını girin.');
    return s;
  }
  const b=secenekler.belgeler;
  const plakalar=new Set<string>();
  const veri={
    tip,faaliyet,unvan:tip==='sirket'?alan(x.unvan,150):undefined,
    kisiBarkod:barkod(x.kisiBarkod,b[tip as 'sirket'|'bireysel']),
    faaliyetBarkod:barkod(x.faaliyetBarkod,b[faaliyet as keyof typeof secenekler.faaliyetler]),
    araclar:araclar.map((a,i)=>{
      const plaka=alan(a?.plaka,16).toUpperCase().replace(/[ -]/g,'');
      if(!/^[A-Z0-9]{5,12}$/.test(plaka)||plakalar.has(plaka)||!secenekler.turler.includes(a.tur)||
         !(a.sahiplik==='ozmal'||(tip==='sirket'&&a.sahiplik==='kiralik')))
        throw new HttpError(400,(i+1)+'. aracın plaka, tür ve kullanım bilgilerini kontrol edin.');
      plakalar.add(plaka);
      const etiket=(i+1)+'. araç · ';
      return {plaka,tur:a.tur,sahiplik:a.sahiplik,aracBarkod:barkod(a.aracBarkod,etiket+b.arac),
        kullanimBarkod:a.sahiplik==='kiralik'?barkod(a.kullanimBarkod,etiket+b.kiralik):undefined};
    })
  };
  // Yetkili sağlayıcı yok. Hiçbir istemci girdisi başarılı sonuç oluşturamaz.
  const durum:BasvuruDurumu=eksikler.length?'eksik_belge':'erisim_yok';
  return {kapsam:'yurtici',durum,eksikler,ozelVeri:koru(veri,id),dogrulamaTarihi:null};
}
