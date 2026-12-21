import db from '../config/db.js';
import type { BelgeKapsami, BelgeTuru } from '@prisma/client';
import { surumSahibi } from '../utils/belgeSahip.js';

// Aynı sahip + aynı tür için bir sonraki sürüm numarası (yeni yükleme eskisini silmez, sürümü artar)
export async function surumNo(
  sahip: { kapsam: BelgeKapsami; ilan_id?: string | null; arac_id?: string | null; kullanici_id?: string | null; sirket_id?: string | null },
  tur: BelgeTuru | string
): Promise<number> {
  const id = surumSahibi(sahip);
  const alan = sahip.kapsam === 'ilan' ? 'ilan_id' : sahip.kapsam === 'arac' ? 'arac_id' : sahip.kapsam === 'kisi' ? 'kullanici_id' : 'sirket_id';
  const sayi = await db.belge.count({ where: { kapsam: sahip.kapsam, belge_turu: tur as BelgeTuru, [alan]: id } });
  return sayi + 1;
}
