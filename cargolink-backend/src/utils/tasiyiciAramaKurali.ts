import { sehirBul, yolKm, enYakinSehir, type Sehir } from './sehirler.js';

// İşverenin "taşıyıcı ara" ekranının kuralları (saf fonksiyonlar, veritabanına dokunmaz).
// İşveren çıkış ili, varış ili ve gidiş tarihi seçer; uygun taşıyıcılar filtrelenir.
// Boş dönüş: taşıyıcının devam eden işi, işverenin yükleme yapacağı ilde, gidiş tarihinden önce bitiyorsa
// taşıyıcı o ilde boş kalır; yükü almak onun için boş dönüşü doldurur. Bu en değerli eşleşmedir.

export interface AramaFiltresi {
  cikis: Sehir;
  varis: Sehir;
  tarih: Date;          // gidiş (yükleme) günü
  yaricapKm: number;    // çıkış ilinden en fazla bu kadar uzaktaki taşıyıcılar listelenir (boş dönüş her zaman listelenir)
}

export interface IsKaydi {
  durum: 'eslesme' | 'tamamlandi';
  cikis_sehri: string;
  varis_sehri: string;
  teslim_tarihi: Date;
}

export interface AdayGirdisi {
  aracSayisi: number;                  // yük için uygun (kapasiteli) aktif araç sayısı
  isler: IsKaydi[];                    // kabul edilmiş işler; tamamlananlar en yeni başta
  konumlar: { enlem: number; boylam: number }[];   // son günlerdeki araç konumları, en yeni başta
  tabanSehir: string | null;           // şirketin kayıtlı şehri
}

export type KonumKaynagi = 'devam_eden_is' | 'arac_konumu' | 'son_is' | 'kayitli_sehir';

export interface AdayDegerlendirme {
  musait_arac: number;
  bos_donus: boolean;
  eve_donus: boolean;                  // boş dönüş yapan işin çıkışı, işverenin varış ili: taşıyıcı eve dönerken yük taşır
  konum: { sehir: string; kaynak: KonumKaynagi; km: number } | null;
  rota_is_sayisi: number;              // aynı çıkış → varış güzergâhında tamamladığı iş
  sebepler: string[];
}

const gun = (d: Date) => d.toISOString().slice(0, 10);
const ayniIl = (a: string | null | undefined, b: Sehir) => sehirBul(a)?.ad === b.ad;

export function adayDegerlendir(aday: AdayGirdisi, f: AramaFiltresi): AdayDegerlendirme | null {
  const tarih = gun(f.tarih);
  const devam = aday.isler.filter(i => i.durum === 'eslesme');
  const bosalan = devam.filter(i => gun(i.teslim_tarihi) <= tarih);        // gidiş gününe kadar biten işler
  const mesgul = devam.length - bosalan.length;                            // gidiş gününde hâlâ yolda olanlar
  const musait = aday.aracSayisi - mesgul;
  if (musait <= 0) return null;                                            // o tarihte boş aracı yok

  const bosDonusIsi = bosalan.find(i => ayniIl(i.varis_sehri, f.cikis));
  const eveDonus = !!bosDonusIsi && ayniIl(bosDonusIsi.cikis_sehri, f.varis);

  // Taşıyıcının gidiş gününde nerede olacağı. Tek araçlı taşıyıcıda öncelik sırası: biten iş > taze konum > son iş > kayıtlı şehir.
  // Birden çok araçlı şirkette (herhangi bir araç yükü alabilir) en yakın aday seçilir.
  const adaylar: { sehir: Sehir; kaynak: KonumKaynagi }[] = [];
  for (const i of bosalan) { const s = sehirBul(i.varis_sehri); if (s) adaylar.push({ sehir: s, kaynak: 'devam_eden_is' }); }
  for (const k of aday.konumlar.slice(0, 1)) adaylar.push({ sehir: enYakinSehir(k), kaynak: 'arac_konumu' });
  const sonIs = aday.isler.find(i => i.durum === 'tamamlandi');
  const sonSehir = sehirBul(sonIs?.varis_sehri); if (sonSehir) adaylar.push({ sehir: sonSehir, kaynak: 'son_is' });
  const taban = sehirBul(aday.tabanSehir); if (taban) adaylar.push({ sehir: taban, kaynak: 'kayitli_sehir' });

  let secilen: { sehir: Sehir; kaynak: KonumKaynagi } | undefined;
  if (aday.aracSayisi > 1) {
    secilen = adaylar.map(a => ({ a, km: a.sehir.ad === f.cikis.ad ? 0 : yolKm(a.sehir, f.cikis) })).sort((x, y) => x.km - y.km)[0]?.a;
  } else {
    secilen = adaylar[0];
  }
  const konum = secilen ? { sehir: secilen.sehir.ad, kaynak: secilen.kaynak, km: secilen.sehir.ad === f.cikis.ad ? 0 : yolKm(secilen.sehir, f.cikis) } : null;

  if (!bosDonusIsi && konum && konum.km > f.yaricapKm) return null;        // çok uzakta (boş dönüş her zaman kalır)

  const rotaIsSayisi = aday.isler.filter(i => i.durum === 'tamamlandi' && ayniIl(i.cikis_sehri, f.cikis) && ayniIl(i.varis_sehri, f.varis)).length;

  const sebepler: string[] = [];
  if (eveDonus) sebepler.push(`Boş dönüş: ${f.cikis.ad} işini bitirip ${f.varis.ad} yönüne (çıkış noktasına) dönüyor`);
  else if (bosDonusIsi) sebepler.push(`Boş dönüş: ${f.cikis.ad} ilindeki işi gidiş tarihinden önce bitiyor, araç orada boş kalıyor`);
  else if (konum && konum.km === 0) sebepler.push(`${f.cikis.ad} ilinde`);
  else if (konum) sebepler.push(`${f.cikis.ad} ilinden yaklaşık ${konum.km} km uzakta`);
  else sebepler.push('Konum bilgisi yok');
  if (rotaIsSayisi > 0) sebepler.push(`Bu güzergâhta ${rotaIsSayisi} iş tamamladı`);

  return { musait_arac: musait, bos_donus: !!bosDonusIsi, eve_donus: eveDonus, konum, rota_is_sayisi: rotaIsSayisi, sebepler };
}

// Sıralama: eve dönüş > boş dönüş > yakın konum > konumu bilinmeyen; eşitlikte güzergâh deneyimi, sonra puan
export function aramaSirala<T extends { degerlendirme: AdayDegerlendirme; puan: number }>(liste: T[]): T[] {
  const anahtar = (x: T) => {
    const d = x.degerlendirme;
    return [d.eve_donus ? 0 : d.bos_donus ? 1 : d.konum ? 2 : 3, d.konum?.km ?? 99999, -d.rota_is_sayisi, -x.puan];
  };
  return [...liste].sort((a, b) => {
    const ka = anahtar(a), kb = anahtar(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return 0;
  });
}
