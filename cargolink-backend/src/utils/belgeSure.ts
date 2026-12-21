// Belge geçerlilik süresi kuralları (saf fonksiyonlar). Zamanlanmış kontrol ve ekranlar aynı kuralı kullanır.
export const YAKLASAN_GUN = 30;
const GUN_MS = 24 * 60 * 60 * 1000;

export type GecerlilikDurumu = 'gecerli' | 'yaklasiyor' | 'dolmus' | null;

export function gecerlilikDurumu(tarih: Date | null, simdi: number = Date.now()): GecerlilikDurumu {
  if (!tarih) return null;
  if (tarih.getTime() + GUN_MS <= simdi) return 'dolmus';
  if (tarih.getTime() - simdi <= YAKLASAN_GUN * GUN_MS) return 'yaklasiyor';
  return 'gecerli';
}

// Bildirim seviyesi: 0 sorun yok, 1 süresi yaklaşıyor, 2 süresi dolmuş
export function sureSeviyesi(tarih: Date | null, simdi: number = Date.now()): 0 | 1 | 2 {
  const d = gecerlilikDurumu(tarih, simdi);
  return d === 'dolmus' ? 2 : d === 'yaklasiyor' ? 1 : 0;
}

// Süre filtresi için tarih aralığı (liste filtreleri): Prisma `gecerlilik_tarihi` koşulunu üretir
export function gecerlilikAraligi(durum: string, simdi: number = Date.now()):
  { gte?: Date; lt?: Date } | null | 'suresiz' {
  const dolmaEsigi = new Date(simdi - GUN_MS);            // bu tarihten önceki tarihler dolmuş sayılır
  const yaklasanSiniri = new Date(simdi + YAKLASAN_GUN * GUN_MS);
  if (durum === 'dolmus') return { lt: new Date(dolmaEsigi.getTime() + 1) };
  if (durum === 'yaklasiyor') return { gte: new Date(dolmaEsigi.getTime() + 1), lt: new Date(yaklasanSiniri.getTime() + 1) };
  if (durum === 'gecerli') return { gte: new Date(yaklasanSiniri.getTime() + 1) };
  if (durum === 'suresiz') return 'suresiz';
  return null;
}
