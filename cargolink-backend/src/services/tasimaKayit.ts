import type { Prisma, TasimaDurumu } from '@prisma/client';
import db from '../config/db.js';
import { atamaDegisimi, AtamaDegisikligi } from '../utils/atamaKurali.js';

type Tx = Prisma.TransactionClient;

// Kabul edilmiş teklif için taşıma kaydını (yoksa) açar. Eski kayıtlar migration ile doldurulur;
// bu fonksiyon yine de kayıt eksikse akışın kırılmaması için güvence sağlar.
export async function tasimaGaranti(tx: Tx, teklif: { id: string; ilan_id: string; sirket_id: string | null; arac_id: string | null; surucu_id: string | null }) {
  const var_ = await tx.tasima.findUnique({ where: { ilan_id: teklif.ilan_id } });
  if (var_) return var_;
  const t = await tx.tasima.create({ data: { ilan_id: teklif.ilan_id, teklif_id: teklif.id, sirket_id: teklif.sirket_id } });
  if (teklif.arac_id || teklif.surucu_id) {
    await tx.tasimaAtamasi.create({ data: { tasima_id: t.id, arac_id: teklif.arac_id, surucu_id: teklif.surucu_id } });
  }
  return t;
}

// Atamayı değiştirir: güncel satır kapanır, değişen çift için yeni satır açılır.
export async function atamaYaz(tx: Tx, tasima_id: string, degisiklik: AtamaDegisikligi, atayan_id: string | null, neden?: string) {
  const acik = await tx.tasimaAtamasi.findFirst({ where: { tasima_id, bitis: null }, orderBy: { baslangic: 'desc' } });
  const karar = atamaDegisimi(acik ? { arac_id: acik.arac_id, surucu_id: acik.surucu_id } : null, degisiklik);
  if (!karar.degisti) return;
  const simdi = new Date();
  if (acik) await tx.tasimaAtamasi.update({ where: { id: acik.id }, data: { bitis: simdi } });
  if (karar.yeniSatirGerekli) {
    await tx.tasimaAtamasi.create({
      data: { tasima_id, arac_id: karar.sonra.arac_id, surucu_id: karar.sonra.surucu_id, atayan_id, baslangic: simdi, neden: neden ?? null }
    });
  }
}

// Taşıma aşaması için asıl kaynak Tasima kaydıdır. Kayıt yoksa (çok eski veri) ilandaki değere düşülür.
export async function tasimaDurumuOku(ilan: { id: string; tasima_durumu: TasimaDurumu }, tx: Tx | typeof db = db): Promise<TasimaDurumu> {
  const t = await tx.tasima.findUnique({ where: { ilan_id: ilan.id }, select: { durum: true } });
  return t?.durum ?? ilan.tasima_durumu;
}
