import db from '../config/db.js';
import { Prisma } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';

export class BildirimService {

  // Transaction içinde de çağrılabilsin diye tx parametresi alır
  static async olustur(
    veri: { kullanici_id: string; tip: string; baslik: string; mesaj: string; link?: string; anahtar?: string },
    tx: Prisma.TransactionClient = db
  ) {
    // anahtar verilirse aynı kullanıcıya aynı olay için ikinci bildirim açılmaz (tekrarlanan hatırlatmaları önler)
    if (veri.anahtar) {
      const s = await tx.bildirim.createMany({
        data: [{ kullanici_id: veri.kullanici_id, tip: veri.tip, baslik: veri.baslik, mesaj: veri.mesaj, link: veri.link ?? null, tekrar_anahtari: veri.anahtar }],
        skipDuplicates: true
      });
      return s.count > 0;
    }
    return tx.bildirim.create({
      data: {
        kullanici_id: veri.kullanici_id,
        tip: veri.tip,
        baslik: veri.baslik,
        mesaj: veri.mesaj,
        link: veri.link ?? null
      }
    });
  }

  static async listele(kullanici_id: string, limit = 50) {
    return db.bildirim.findMany({
      where: { kullanici_id },
      orderBy: { tarih: 'desc' },
      take: limit
    });
  }

  static async okunduIsaretle(id: string, kullanici_id: string) {
    const sonuc = await db.bildirim.updateMany({
      where: { id, kullanici_id },
      data: { okundu: true }
    });
    if (sonuc.count === 0) throw new HttpError(404, 'Bildirim bulunamadı.');
  }

  static async hepsiniOku(kullanici_id: string) {
    await db.bildirim.updateMany({
      where: { kullanici_id, okundu: false },
      data: { okundu: true }
    });
  }
}
