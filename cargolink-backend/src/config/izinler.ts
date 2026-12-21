import type { SirketRolu } from '@prisma/client';

// Şirket içi yetki matrisi (RBAC). Platform rolü (isveren/tasiyici/admin) ayrıdır; bu tablo taşıyıcı şirketi içindir.
export type Izin =
  | 'sirket.gor' | 'sirket.yonet' | 'uye.yonet'
  | 'arac.gor' | 'arac.yonet'
  | 'tasima.gor' | 'tasima.yonet' | 'teklif.ver'
  | 'belge.gor' | 'belge.yukle'
  | 'filo.gor' | 'odeme.gor';

const TUMU: Izin[] = [
  'sirket.gor', 'sirket.yonet', 'uye.yonet', 'arac.gor', 'arac.yonet',
  'tasima.gor', 'tasima.yonet', 'teklif.ver', 'belge.gor', 'belge.yukle', 'filo.gor', 'odeme.gor'
];

export const IZIN_MATRISI: Record<SirketRolu, Izin[]> = {
  sahip: TUMU,
  yonetici: TUMU,
  operasyon: ['sirket.gor', 'arac.gor', 'arac.yonet', 'tasima.gor', 'tasima.yonet', 'teklif.ver', 'filo.gor'],
  belge_sorumlusu: ['sirket.gor', 'arac.gor', 'tasima.gor', 'belge.gor', 'belge.yukle'],
  surucu: ['tasima.gor', 'tasima.yonet', 'belge.gor', 'belge.yukle']  // kapsamı servis katmanında "kendisine atananlar" ile sınırlanır
};

export function izinVarMi(rol: SirketRolu | null | undefined, izin: Izin): boolean {
  if (!rol) return false;
  return IZIN_MATRISI[rol]?.includes(izin) ?? false;
}
