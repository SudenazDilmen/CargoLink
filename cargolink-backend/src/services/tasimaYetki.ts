import { sirketRolu } from './teklifTarafi.js';
import { izinVarMi } from '../config/izinler.js';

export interface TasimaErisimi { yazma: boolean }

// Kabul edilmiş bir teklife (taşımaya) kimlerin erişebileceğini belirler:
//  - teklifi veren kullanıcı (şirket sahibi): tam yetki
//  - aynı şirketin sahip/yönetici/operasyon üyeleri: tam yetki (tasima.yonet)
//  - belge sorumlusu: yalnızca görüntüleme
//  - sürücü: yalnızca kendisine atanan işte tam yetki
export async function tasimaErisimi(
  kabul: { tasiyici_id: string; sirket_id: string | null; surucu_id: string | null } | null,
  kullanici_id: string
): Promise<TasimaErisimi | null> {
  if (!kabul) return null;
  if (!kabul.sirket_id) return kabul.tasiyici_id === kullanici_id ? { yazma: true } : null;

  // Şirket işi: yetki, kişinin O ŞİRKETTEKİ güncel üyeliğinden gelir (aktif şirket seçimi gerekmez; ayrılan çalışan erişimini kaybeder)
  const rol = await sirketRolu(kullanici_id, kabul.sirket_id);
  if (!rol) return null;
  if (rol === 'surucu') return kabul.surucu_id === kullanici_id ? { yazma: true } : null;
  if (!izinVarMi(rol, 'tasima.gor')) return null;
  return { yazma: izinVarMi(rol, 'tasima.yonet') };
}
