import db from '../config/db.js';
import { Prisma } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { teklifTarafindaMi, teklifTarafiKullanicilari } from './teklifTarafi.js';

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

    // Taşıyıcı tarafı: bireyselde teklifi veren kişi; kurumsalda şirketin yetkilileri (sahip/yönetici/operasyon) şirket adına değerlendirir.
    // Şirket adına işveren için TEK değerlendirme yazılır (kim yazarsa yazsın); iş itibarı şirkete bağlanır.
    let degerlendirilen_id: string;
    let sirket_id: string | null = null;
    const isverenMi = kullanici_id === isveren_id;
    if (isverenMi) { degerlendirilen_id = tasiyici_id; sirket_id = kabulTeklif.sirket_id; }
    else if (await teklifTarafindaMi(kullanici_id, kabulTeklif, 'teklif.ver')) degerlendirilen_id = isveren_id;
    else throw new HttpError(403, 'Bu işi değerlendirme yetkiniz yok.');

    const mevcut = isverenMi
      ? await db.degerlendirme.findUnique({ where: { ilan_id_degerlendiren_id: { ilan_id: veri.ilan_id, degerlendiren_id: kullanici_id } } })
      : await db.degerlendirme.findFirst({ where: { ilan_id: veri.ilan_id, degerlendirilen_id: isveren_id } });
    if (mevcut) throw new HttpError(409, isverenMi ? 'Bu işi zaten değerlendirdiniz.' : 'Şirketiniz bu işi zaten değerlendirmiş.');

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
          sirket_id,
          puan,
          yorum: veri.yorum?.trim() || null
        }
      });

      // Taşıyıcı tarafı değerlendirildiyse: şirket ortalaması (kurumsal itibar) ve teklifi veren kişinin profil ortalaması yeniden hesaplanır
      if (sirket_id) {
        const o = await tx.degerlendirme.aggregate({ where: { sirket_id }, _avg: { puan: true } });
        await tx.sirket.update({ where: { id: sirket_id }, data: { ortalama_puan: new Prisma.Decimal(Math.round((o._avg.puan ?? 0) * 100) / 100) } });
      }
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

      // Bildirim: değerlendirilen taraf şirketse şirketin yetkililerine de gider
      const alicilar = new Set<string>([degerlendirilen_id]);
      if (isverenMi) for (const k of await teklifTarafiKullanicilari(kabulTeklif, 'teklif.ver')) alicilar.add(k);
      for (const alici of alicilar) {
        await BildirimService.olustur({
          kullanici_id: alici,
          tip: 'degerlendirme',
          baslik: 'Yeni bir değerlendirme aldınız',
          mesaj: `${degerlendiren?.ad ?? ''} ${degerlendiren?.soyad ?? ''} "${ilan.baslik}" işi için ${isverenMi && sirket_id ? 'şirketinize' : 'size'} ${puan}/5 puan verdi.`.replace(/\s+/g, ' '),
          link: `/ilanlar/${ilan.id}`
        }, tx);
      }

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
    const kendi = await db.degerlendirme.findUnique({
      where: { ilan_id_degerlendiren_id: { ilan_id, degerlendiren_id: kullanici_id } }
    });
    if (kendi) return kendi;
    // Şirket adına yazılmış değerlendirme: şirketin yetkilileri de "değerlendirildi" görür
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id }, select: { isveren_id: true } });
    const kabul = await db.teklif.findFirst({ where: { ilan_id, durum: 'kabul_edildi' } });
    if (!ilan || !kabul?.sirket_id || !(await teklifTarafindaMi(kullanici_id, kabul, 'teklif.ver'))) return null;
    return db.degerlendirme.findFirst({ where: { ilan_id, degerlendirilen_id: ilan.isveren_id } });
  }
}
