import { SirketService } from './sirketService.js';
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
  if (kabul.tasiyici_id === kullanici_id) return { yazma: true };

  const u = await SirketService.uyelikBul(kullanici_id);
  if (!u || !kabul.sirket_id || u.sirket_id !== kabul.sirket_id) return null;

  if (u.sirket_rolu === 'surucu') return kabul.surucu_id === kullanici_id ? { yazma: true } : null;
  if (!izinVarMi(u.sirket_rolu, 'tasima.gor')) return null;
  return { yazma: izinVarMi(u.sirket_rolu, 'tasima.yonet') };
}
