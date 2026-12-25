import db from '../config/db.js';
import { Prisma } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';

export class JobService {

  // 1. İlan Oluşturma
  static async createJob(jobData: {
    isveren_id: string;
    baslik: string;
    aciklama: string;
    cikis_sehri: string;
    varis_sehri: string;
    yuk_turu: string;
    tonaj: number;
    beklenen_fiyat?: number;
    yukleme_tarihi: string;
    teslim_tarihi: string;
    acil_mi?: boolean;
    esya_ozelligi?: string;
    istenen_belgeler?: string[];
  }) {
    const priTonaj = new Prisma.Decimal(jobData.tonaj);
    const priFiyat = jobData.beklenen_fiyat ? new Prisma.Decimal(jobData.beklenen_fiyat) : null;

    return db.ilan.create({
      data: {
        isveren_id: jobData.isveren_id,
        baslik: jobData.baslik,
        aciklama: jobData.aciklama,
        cikis_sehri: jobData.cikis_sehri,
        varis_sehri: jobData.varis_sehri,
        yuk_turu: jobData.yuk_turu,
        tonaj: priTonaj,
        beklenen_fiyat: priFiyat,
        yukleme_tarihi: new Date(jobData.yukleme_tarihi),
        teslim_tarihi: new Date(jobData.teslim_tarihi),
        acil_mi: jobData.acil_mi || false,
        esya_ozelligi: jobData.esya_ozelligi || null,
        istenen_belgeler: (jobData.istenen_belgeler ?? []) as any,
      }
    });
  }

  // 2. Tüm aktif ilanlar
  // Teklif detayları (fiyat, mesaj, taşıyıcı) herkese açık listede gösterilmez;
  // sadece sayı için id'leri döner.
  static async getAllActiveJobs() {
    return db.ilan.findMany({
      where: { durum: 'aktif' },
      orderBy: { olusturma_tarihi: 'desc' },
      include: {
        isveren: {
          // telefon listede dönmez (KVKK): yalnızca ilan sahibi / eşleşen taraf detayda görür
          select: { id: true, ad: true, soyad: true }
        },
        teklifler: { select: { id: true } }
      }
    });
  }

  // 3. Tek ilan getir
  static async getJobById(id: string) {
    return db.ilan.findUnique({
      where: { id },
      include: {
        isveren: {
          select: { id: true, ad: true, soyad: true, telefon: true }
        },
        teklifler: {
          include: {
            tasiyici: {
              select: { id: true, ad: true, soyad: true }
            },
            sirket: { select: { unvan: true, tur: true } }
          }
        }
      }
    });
  }

  // 4. İşverenin kendi ilanları
  static async getMyJobs(isveren_id: string) {
    return db.ilan.findMany({
      where: { isveren_id },
      orderBy: { olusturma_tarihi: 'desc' },
      include: {
        teklifler: true
      }
    });
  }

  // 5. İlan sil
  static async deleteJob(id: string, isveren_id: string) {
    const ilan = await db.ilan.findUnique({ where: { id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu ilanı silme yetkiniz yok.');
    if (ilan.durum === 'eslesme' || ilan.durum === 'tamamlandi') {
      throw new HttpError(400, 'Eşleşmiş veya tamamlanmış ilanlar silinemez.');
    }
    return db.ilan.delete({ where: { id } });
  }

  // 6. İşi tamamla: ilan → tamamlandi, taşıyıcı için iş geçmişi kaydı, bildirim
  static async completeJob(id: string, isveren_id: string) {
    return db.$transaction(async (tx) => {
      const ilan = await tx.ilan.findUnique({
        where: { id },
        include: { teklifler: { where: { durum: 'kabul_edildi' }, take: 1 } }
      });
      if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
      if (ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu ilanı tamamlama yetkiniz yok.');

      const kabul = ilan.teklifler[0];
      if (ilan.durum !== 'eslesme' || !kabul) {
        throw new HttpError(400, 'Sadece eşleşmiş ilanlar tamamlanabilir.');
      }

      const guncel = await tx.ilan.update({
        where: { id },
        data: { durum: 'tamamlandi' }
      });

      await tx.isGecmisi.create({
        data: {
          kullanici_id: kabul.tasiyici_id,
          ilan_id: id,
          kazanc_bedel: kabul.teklif_fiyat
        }
      });

      await BildirimService.olustur({
        kullanici_id: kabul.tasiyici_id,
        tip: 'is_tamamlandi',
        baslik: 'İş tamamlandı',
        mesaj: `"${ilan.baslik}" işi tamamlandı olarak işaretlendi. İşvereni değerlendirebilirsiniz.`,
        link: `/ilanlar/${id}`
      }, tx);

      return guncel;
    });
  }
}
