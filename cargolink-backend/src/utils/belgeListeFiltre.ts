import { gecerlilikAraligi } from './belgeSure.js';

export const DURUMLAR = ['beklemede', 'onaylandi', 'reddedildi'] as const;
export const KAPSAMLAR = ['ilan', 'sirket', 'arac', 'kisi'] as const;
export const GECERLILIKLER = ['gecerli', 'yaklasiyor', 'dolmus', 'suresiz'] as const;

export interface ListeSorgusu {
  kapsam?: string; tur?: string; durum?: string; gecerlilik?: string; sirket_id?: string; q?: string;
  tum_surumler?: string; sayfa?: string; limit?: string;
}

// Sorgu parametrelerini doğrular ve Prisma `where` parçasına çevirir (bilinmeyen değerler yok sayılır, hata vermez)
export function listeFiltresi(s: ListeSorgusu, turler: string[], simdi: number = Date.now()) {
  const where: Record<string, any> = {};
  if (s.kapsam && (KAPSAMLAR as readonly string[]).includes(s.kapsam)) where.kapsam = s.kapsam;
  if (s.tur && turler.includes(s.tur)) where.belge_turu = s.tur;
  if (s.durum && (DURUMLAR as readonly string[]).includes(s.durum)) where.durum = s.durum;
  if (s.sirket_id) where.sirket_id = s.sirket_id;
  if (s.gecerlilik && (GECERLILIKLER as readonly string[]).includes(s.gecerlilik)) {
    const aralik = gecerlilikAraligi(s.gecerlilik, simdi);
    if (aralik === 'suresiz') where.gecerlilik_tarihi = null;
    else if (aralik) where.gecerlilik_tarihi = aralik;
  }
  // Varsayılan: yalnızca güncel sürümler; geçmiş için tum_surumler=1
  if (s.tum_surumler !== '1') where.guncel_surum = true;
  const q = (s.q ?? '').trim().slice(0, 80);
  const sayfa = Math.max(1, Number.parseInt(s.sayfa ?? '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(s.limit ?? '25', 10) || 25));
  return { where, q, sayfa, limit, skip: (sayfa - 1) * limit };
}
