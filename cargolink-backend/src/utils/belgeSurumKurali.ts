// Belge sürümleri: karşılaştırma ve "geçerli sürüm" kuralları (saf fonksiyonlar).
export interface SurumSatiri {
  id: string; surum_no: number; durum: string; dosya_adi: string; boyut: number; dosya_hash?: string | null;
  gecerlilik_tarihi: Date | null; yukleyen_id?: string | null; yerine_gecen_id?: string | null; yuklenme_tarihi: Date;
  on_kontrol?: any;
}

export interface FarkSatiri { alan: string; etiket: string; once: string; sonra: string; degisti: boolean }

const tarih = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : '—');
const riskSayisi = (o: any) => (Array.isArray(o?.risk_uyarilari) ? o.risk_uyarilari.length : 0);

// İki sürümü yan yana karşılaştırır: yeni yüklenen sürümde ne değişti?
export function surumFarki(a: SurumSatiri, b: SurumSatiri): FarkSatiri[] {
  const satir = (alan: string, etiket: string, x: string, y: string): FarkSatiri => ({ alan, etiket, once: x, sonra: y, degisti: x !== y });
  return [
    satir('surum_no', 'Sürüm', `v${a.surum_no}`, `v${b.surum_no}`),
    satir('dosya_adi', 'Dosya adı', a.dosya_adi, b.dosya_adi),
    satir('boyut', 'Dosya boyutu', `${Math.round(a.boyut / 1024)} KB`, `${Math.round(b.boyut / 1024)} KB`),
    satir('ayni_dosya', 'Dosya içeriği', 'ayrı', (a.dosya_hash && b.dosya_hash && a.dosya_hash === b.dosya_hash) ? 'AYNI dosya (içerik değişmemiş)' : 'ayrı'),
    satir('gecerlilik_tarihi', 'Geçerlilik tarihi', tarih(a.gecerlilik_tarihi), tarih(b.gecerlilik_tarihi)),
    satir('durum', 'Durum', a.durum, b.durum),
    satir('yukleyen_id', 'Yükleyen', a.yukleyen_id ?? '—', b.yukleyen_id ?? '—'),
    satir('risk', 'Risk işareti sayısı', String(riskSayisi(a.on_kontrol)), String(riskSayisi(b.on_kontrol))),
    satir('yuklenme_tarihi', 'Yüklenme tarihi', tarih(a.yuklenme_tarihi), tarih(b.yuklenme_tarihi))
  ];
}

// Bir belge grubunun şu an "geçerli" sürümü: yerine geçilmemiş en yeni onaylı sürüm
export function gecerliSurum<T extends SurumSatiri>(surumler: T[]): T | null {
  return [...surumler]
    .filter(s => s.durum === 'onaylandi' && !s.yerine_gecen_id)
    .sort((x, y) => y.surum_no - x.surum_no)[0] ?? null;
}
