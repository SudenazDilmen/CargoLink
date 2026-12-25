import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { SirketService } from './sirketService.js';

async function uyelik(kullanici_id: string) {
  const u = await SirketService.uyelikBul(kullanici_id);
  if (!u) throw new HttpError(404, 'Bu hesaba bağlı bir şirket bulunamadı.');
  return u;
}

export class KurumsalService {

  // Kurumsal panel özeti: sayılar, para içermez (para bilgisi ayrıca odeme.gor ile korunur)
  static async ozet(kullanici_id: string) {
    const u = await uyelik(kullanici_id);
    const sirket_id = u.sirket_id;
    const simdi = new Date();
    const otuzGun = new Date(simdi.getTime() + 30 * 86400000);

    const [araclar, aracOnayli, aktifTasima, tamamlanan, bekleyenTeklif, kabulTeklif, belgeYaklasan, belgeDolmus, belgeReddedilen] = await Promise.all([
      db.arac.count({ where: { sirket_id, aktif: true } }),
      db.arac.count({ where: { sirket_id, aktif: true, onaylandi: true } }),
      db.tasima.count({ where: { sirket_id, durum: { not: 'teslim_edildi' } } }),
      db.tasima.count({ where: { sirket_id, durum: 'teslim_edildi' } }),
      db.teklif.count({ where: { sirket_id, durum: 'beklemede' } }),
      db.teklif.count({ where: { sirket_id, durum: 'kabul_edildi' } }),
      db.belge.count({ where: { sirket_id, guncel_surum: true, gecerlilik_tarihi: { gte: simdi, lte: otuzGun } } }),
      db.belge.count({ where: { sirket_id, guncel_surum: true, gecerlilik_tarihi: { lt: simdi } } }),
      db.belge.count({ where: { sirket_id, guncel_surum: true, durum: 'reddedildi' } })
    ]);

    // Atanmamış taşıma: şirketin devam eden taşımalarından açık ataması olmayanlar
    const atanmamis = await db.tasima.count({
      where: { sirket_id, durum: { not: 'teslim_edildi' }, NOT: { atamalar: { some: { bitis: null, arac_id: { not: null } } } } }
    });

    return {
      benim_rolum: u.sirket_rolu,
      sirket: { id: sirket_id, unvan: u.unvan, tur: u.sirket_tur, onaylandi: u.onaylandi },
      arac: { aktif: araclar, onayli: aracOnayli },
      tasima: { devam_eden: aktifTasima, tamamlanan, atanmamis },
      teklif: { bekleyen: bekleyenTeklif, kabul_edilen: kabulTeklif },
      belge: { suresi_yaklasan: belgeYaklasan, suresi_dolmus: belgeDolmus, reddedilen: belgeReddedilen }
    };
  }

  // Şirketin taşımaları
  static async tasimalar(kullanici_id: string) {
    const u = await uyelik(kullanici_id);
    const liste = await db.tasima.findMany({
      where: { sirket_id: u.sirket_id },
      orderBy: { baslangic_tarihi: 'desc' },
      take: 200,
      include: {
        ilan: { select: { id: true, baslik: true, cikis_sehri: true, varis_sehri: true, yuk_turu: true, tonaj: true, teslim_tarihi: true } },
        atamalar: {
          where: { bitis: null },
          select: { arac: { select: { plaka: true, arac_turu: true } } }
        }
      }
    });
    return liste.map(t => ({
      id: t.id, ilan_id: t.ilan.id, baslik: t.ilan.baslik, cikis: t.ilan.cikis_sehri, varis: t.ilan.varis_sehri,
      yuk_turu: t.ilan.yuk_turu, tonaj: Number(t.ilan.tonaj), teslim_tarihi: t.ilan.teslim_tarihi,
      durum: t.durum, baslangic_tarihi: t.baslangic_tarihi, teslim_edildi_tarihi: t.teslim_tarihi,
      arac: t.atamalar.find(a => a.arac)?.arac ?? null
    }));
  }
}
