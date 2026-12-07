import db from '../config/db.js';
import { Prisma } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';

export class DegerlendirmeService {

  // 1. Tamamlanmış bir iş için karşı tarafı değerlendir
  static async olustur(kullanici_id: string, veri: { ilan_id: string; puan: number; yorum?: string }) {
    const puan = Number(veri.puan);
    if (!Number.isInteger(puan) || puan < 1 || puan > 5) {
      throw new HttpError(400, 'Puan 1 ile 5 arasında bir tam sayı olmalıdır.');
    }

    const ilan = await db.ilan.findUnique({
      where: { id: veri.ilan_id },
      include: {
        teklifler: { where: { durum: 'kabul_edildi' }, take: 1 }
      }
    });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.durum !== 'tamamlandi') throw new HttpError(400, 'Sadece tamamlanmış işler değerlendirilebilir.');

    const kabulTeklif = ilan.teklifler[0];
    if (!kabulTeklif) throw new HttpError(400, 'Bu iş için kabul edilmiş bir teklif bulunamadı.');

    const isveren_id = ilan.isveren_id;
    const tasiyici_id = kabulTeklif.tasiyici_id;

    let degerlendirilen_id: string;
    if (kullanici_id === isveren_id) degerlendirilen_id = tasiyici_id;
    else if (kullanici_id === tasiyici_id) degerlendirilen_id = isveren_id;
    else throw new HttpError(403, 'Bu işi değerlendirme yetkiniz yok.');

    const mevcut = await db.degerlendirme.findUnique({
      where: { ilan_id_degerlendiren_id: { ilan_id: veri.ilan_id, degerlendiren_id: kullanici_id } }
    });
    if (mevcut) throw new HttpError(409, 'Bu işi zaten değerlendirdiniz.');

    const degerlendiren = await db.kullanici.findUnique({
      where: { id: kullanici_id },
      select: { ad: true, soyad: true }
    });

    return db.$transaction(async (tx) => {
      const kayit = await tx.degerlendirme.create({
        data: {
          ilan_id: veri.ilan_id,
          degerlendiren_id: kullanici_id,
          degerlendirilen_id,
          puan,
          yorum: veri.yorum?.trim() || null
        }
      });

      // Taşıyıcı değerlendirildiyse profil ortalamasını yeniden hesapla
      if (degerlendirilen_id === tasiyici_id) {
        const ort = await tx.degerlendirme.aggregate({
          where: { degerlendirilen_id: tasiyici_id },
          _avg: { puan: true }
        });
        const ortalama = Math.round((ort._avg.puan ?? 0) * 100) / 100;
        await tx.tasiyiciProfil.update({
          where: { kullanici_id: tasiyici_id },
          data: { ortalama_puan: new Prisma.Decimal(ortalama) }
        });
      }

      await BildirimService.olustur({
        kullanici_id: degerlendirilen_id,
        tip: 'degerlendirme',
        baslik: 'Yeni bir değerlendirme aldınız',
        mesaj: `${degerlendiren?.ad ?? ''} ${degerlendiren?.soyad ?? ''} "${ilan.baslik}" işi için size ${puan}/5 puan verdi.`.replace(/\s+/g, ' '),
        link: `/ilanlar/${ilan.id}`
      }, tx);

      return kayit;
    });
  }

  // 2. Bir kullanıcının aldığı değerlendirmeler + ortalama
  static async kullaniciDegerlendirmeleri(kullanici_id: string) {
    const [liste, ozet] = await Promise.all([
      db.degerlendirme.findMany({
        where: { degerlendirilen_id: kullanici_id },
        orderBy: { tarih: 'desc' },
        include: {
          degerlendiren: { select: { id: true, ad: true, soyad: true } },
          ilan: { select: { id: true, baslik: true } }
        }
      }),
      db.degerlendirme.aggregate({
        where: { degerlendirilen_id: kullanici_id },
        _avg: { puan: true },
        _count: { puan: true }
      })
    ]);

    return {
      ortalama: Math.round((ozet._avg.puan ?? 0) * 100) / 100,
      adet: ozet._count.puan,
      degerlendirmeler: liste
    };
  }

  // 3. Bu ilan için ben bir değerlendirme yapmış mıyım?
  static async benimDegerlendirmem(ilan_id: string, kullanici_id: string) {
    return db.degerlendirme.findUnique({
      where: { ilan_id_degerlendiren_id: { ilan_id, degerlendiren_id: kullanici_id } }
    });
  }
}
