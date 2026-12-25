import db from '../config/db.js';
import type { Prisma, BelgeKapsami, BelgeTuru } from '@prisma/client';
import { surumSahibi } from '../utils/belgeSahip.js';

type Istemci = Prisma.TransactionClient | typeof db;
export interface BelgeSahibi { kapsam: BelgeKapsami; ilan_id?: string | null; arac_id?: string | null; kullanici_id?: string | null; sirket_id?: string | null }

const ALAN: Record<BelgeKapsami, 'ilan_id' | 'arac_id' | 'kullanici_id' | 'sirket_id'> = {
  ilan: 'ilan_id', arac: 'arac_id', kisi: 'kullanici_id', sirket: 'sirket_id', teklif: 'ilan_id'
};

// Aynı sahip + aynı tür = bir belgenin sürümleri
export function grupKosulu(sahip: BelgeSahibi, tur: BelgeTuru | string): Prisma.BelgeWhereInput {
  return { kapsam: sahip.kapsam, belge_turu: tur as BelgeTuru, [ALAN[sahip.kapsam]]: surumSahibi(sahip) };
}

// Aynı sahip + tür için bir sonraki sürüm numarası (yeni yükleme eskisini silmez, sürümü artar)
export async function surumNo(sahip: BelgeSahibi, tur: BelgeTuru | string, istemci: Istemci = db): Promise<number> {
  return (await istemci.belge.count({ where: grupKosulu(sahip, tur) })) + 1;
}

// Yeni sürüm yüklenirken: önceki sürümler "güncel" olmaktan çıkar. ONAY YENİ SÜRÜME AKTARILMAZ:
// yeni sürüm her zaman "beklemede" başlar, eski onaylı sürüm yeni sürüm onaylanana kadar geçerli kalır.
export async function yeniSurumAc(sahip: BelgeSahibi, tur: BelgeTuru | string, tx: Prisma.TransactionClient) {
  await tx.belge.updateMany({ where: { ...grupKosulu(sahip, tur), guncel_surum: true }, data: { guncel_surum: false } });
  return surumNo(sahip, tur, tx);
}

// Bir sürüm ONAYLANDIĞINDA: kendisinden eski onaylı sürümler geçersiz sayılır (yerine_gecen_id);
// kendisinden daha yeni onaylı bir sürüm zaten varsa bu sürümün kendisi yerine geçilmiş olur.
export async function yerineGecir(tx: Prisma.TransactionClient, belge: BelgeSahibi & { id: string; belge_turu: BelgeTuru; surum_no: number }) {
  const grup = grupKosulu(belge, belge.belge_turu);
  await tx.belge.updateMany({
    where: { ...grup, durum: 'onaylandi', id: { not: belge.id }, surum_no: { lt: belge.surum_no }, yerine_gecen_id: null },
    data: { yerine_gecen_id: belge.id }
  });
  const yeni = await tx.belge.findFirst({ where: { ...grup, durum: 'onaylandi', surum_no: { gt: belge.surum_no } }, orderBy: { surum_no: 'desc' }, select: { id: true } });
  if (yeni) await tx.belge.update({ where: { id: belge.id }, data: { yerine_gecen_id: yeni.id } });
}
