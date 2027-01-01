import type { Prisma } from '@prisma/client';
import { gun } from './filo.js';

export async function tasimaGecmisi(db: Prisma.TransactionClient, tasiyici: string) {
  const [teslimler, eski] = await Promise.all([
    db.gorusme.findMany({
      where: { tasiyici, durum: 'teslim' },
      select: {
        id: true, durum: true, bas: true, son: true, cikis: true, varis: true,
        testTutar: true, testHavuzTarihi: true, testAktarimTarihi: true,
        tur: true, plaka: true, ton: true, yuk: true, fiyatlar: true, puan: true
      }
    }),
    db.isGecmisi.findMany({
      where: { kullanici_id: tasiyici, ilan: { durum: 'tamamlandi' } },
      select: {
        id: true, tamamlama_tarihi: true, kazanc_bedel: true,
        ilan: { select: { durum: true, cikis_sehri: true, varis_sehri: true, yuk_turu: true, tonaj: true } }
      }
    })
  ]);
  const arsiv = eski.map(({id, ilan, tamamlama_tarihi, kazanc_bedel}) => ({
    id: 'arsiv-' + id, durum: ilan.durum, son: gun(tamamlama_tarihi),
    cikis: ilan.cikis_sehri, varis: ilan.varis_sehri, yuk: ilan.yuk_turu,
    ton: Number(ilan.tonaj), bedel: Number(kazanc_bedel)
  }));
  return [...teslimler, ...arsiv].sort((a,b) => b.son.localeCompare(a.son));
}
