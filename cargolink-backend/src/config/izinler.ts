import type { SirketRolu } from '@prisma/client';

// Şirket içi yetki matrisi (RBAC). Platform rolü (isveren/tasiyici/admin) ayrıdır; bu tablo taşıyıcı şirketi içindir.
export type Izin =
  | 'sirket.gor' | 'sirket.yonet' | 'uye.yonet'
  | 'arac.gor' | 'arac.yonet'
  | 'tasima.gor' | 'tasima.yonet' | 'teklif.ver'
  | 'belge.gor' | 'belge.yukle' | 'arac.belge'
  | 'filo.gor' | 'odeme.gor'
  | 'surucu.gor' | 'surucu.yonet';

const TUMU: Izin[] = [
  'sirket.gor', 'sirket.yonet', 'uye.yonet', 'arac.gor', 'arac.yonet',
  'tasima.gor', 'tasima.yonet', 'teklif.ver', 'belge.gor', 'belge.yukle', 'arac.belge', 'filo.gor', 'odeme.gor', 'surucu.gor', 'surucu.yonet'
];

export const IZIN_MATRISI: Record<SirketRolu, Izin[]> = {
  sahip: TUMU,
  yonetici: TUMU,
  operasyon: ['sirket.gor', 'arac.gor', 'arac.yonet', 'tasima.gor', 'tasima.yonet', 'teklif.ver', 'filo.gor', 'surucu.gor', 'surucu.yonet'],
  belge_sorumlusu: ['sirket.gor', 'arac.gor', 'tasima.gor', 'belge.gor', 'belge.yukle'],
  // Filo yöneticisi: araç, filo, araç belgeleri ve müsaitlik. Şirket yönetimi, ekip, mali/ödeme ve diğer belgeler (vergi levhası, sürücü kişisel belgeleri) YOK.
  filo_yoneticisi: ['sirket.gor', 'arac.gor', 'arac.yonet', 'arac.belge', 'filo.gor', 'tasima.gor', 'surucu.gor'],
  surucu: ['tasima.gor', 'tasima.yonet']  // kapsamı servis katmanında "kendisine atananlar" ile sınırlanır
};

export function izinVarMi(rol: SirketRolu | null | undefined, izin: Izin): boolean {
  if (!rol) return false;
  return IZIN_MATRISI[rol]?.includes(izin) ?? false;
}
