import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { SirketService } from './sirketService.js';
import { ehliyetDurumu, ehliyetSinifiDogrula, gunDogrula } from '../utils/kurumsalKurali.js';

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

    const [araclar, aracOnayli, suruculer, musaitSurucu, aktifTasima, tamamlanan, bekleyenTeklif, kabulTeklif, belgeYaklasan, belgeDolmus, belgeReddedilen] = await Promise.all([
      db.arac.count({ where: { sirket_id, aktif: true } }),
      db.arac.count({ where: { sirket_id, aktif: true, onaylandi: true } }),
      db.sirketUyesi.count({ where: { sirket_id, rol: 'surucu', aktif: true } }),
      db.sirketUyesi.count({ where: { sirket_id, rol: 'surucu', aktif: true, musait: true } }),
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
      surucu: { aktif: suruculer, musait: musaitSurucu },
      tasima: { devam_eden: aktifTasima, tamamlanan, atanmamis },
      teklif: { bekleyen: bekleyenTeklif, kabul_edilen: kabulTeklif },
      belge: { suresi_yaklasan: belgeYaklasan, suresi_dolmus: belgeDolmus, reddedilen: belgeReddedilen }
    };
  }

  static async suruculer(kullanici_id: string) {
    const u = await uyelik(kullanici_id);
    const uyeler = await db.sirketUyesi.findMany({
      where: { sirket_id: u.sirket_id, rol: 'surucu' },
      orderBy: { olusturma_tarihi: 'asc' },
      include: { kullanici: { select: { id: true, ad: true, soyad: true, telefon: true, email: true } } }
    });
    const idler = uyeler.map(x => x.kullanici_id);
    const atamalar = idler.length ? await db.tasimaAtamasi.findMany({
      where: { surucu_id: { in: idler }, bitis: null, tasima: { sirket_id: u.sirket_id, durum: { not: 'teslim_edildi' } } },
      select: { surucu_id: true, tasima: { select: { ilan: { select: { id: true, baslik: true } } } } }
    }) : [];
    return uyeler.map(x => ({
      uye_id: x.id, kullanici_id: x.kullanici_id, ad: x.kullanici.ad, soyad: x.kullanici.soyad, telefon: x.kullanici.telefon, email: x.kullanici.email,
      aktif: x.aktif, musait: x.musait, ehliyet_sinifi: x.ehliyet_sinifi,
      ehliyet_gecerlilik: x.ehliyet_gecerlilik ? x.ehliyet_gecerlilik.toISOString().slice(0, 10) : null,
      ehliyet_durumu: ehliyetDurumu(x.ehliyet_gecerlilik),
      aktif_isler: atamalar.filter(a => a.surucu_id === x.kullanici_id).map(a => a.tasima.ilan)
    }));
  }

  static async surucuGuncelle(kullanici_id: string, uye_id: string, veri: Record<string, unknown>) {
    const u = await uyelik(kullanici_id);
    const hedef = await db.sirketUyesi.findUnique({ where: { id: uye_id } });
    if (!hedef || hedef.sirket_id !== u.sirket_id || hedef.rol !== 'surucu') throw new HttpError(404, 'Sürücü bulunamadı.');

    const data: Record<string, unknown> = {};
    if (veri.ehliyet_sinifi !== undefined) data.ehliyet_sinifi = ehliyetSinifiDogrula(veri.ehliyet_sinifi);
    if (veri.ehliyet_gecerlilik !== undefined) data.ehliyet_gecerlilik = gunDogrula(veri.ehliyet_gecerlilik, 'Ehliyet geçerlilik tarihi');
    if (veri.musait !== undefined) {
      if (typeof veri.musait !== 'boolean') throw new HttpError(400, 'Müsaitlik değeri geçersiz.');
      data.musait = veri.musait;
    }
    if (Object.keys(data).length === 0) throw new HttpError(400, 'Güncellenecek alan yok.');
    await db.sirketUyesi.update({ where: { id: uye_id }, data });
    return { uye_id };
  }

  // Şirketin taşımaları. Sürücü yalnızca kendisine atananları görür.
  static async tasimalar(kullanici_id: string) {
    const u = await uyelik(kullanici_id);
    const sadeceKendi = u.sirket_rolu === 'surucu';
    const liste = await db.tasima.findMany({
      where: {
        sirket_id: u.sirket_id,
        ...(sadeceKendi ? { atamalar: { some: { surucu_id: kullanici_id, bitis: null } } } : {})
      },
      orderBy: { baslangic_tarihi: 'desc' },
      take: 200,
      include: {
        ilan: { select: { id: true, baslik: true, cikis_sehri: true, varis_sehri: true, yuk_turu: true, tonaj: true, teslim_tarihi: true } },
        atamalar: {
          where: { bitis: null },
          select: { arac: { select: { plaka: true, arac_turu: true } }, surucu: { select: { ad: true, soyad: true } } }
        }
      }
    });
    return liste.map(t => ({
      id: t.id, ilan_id: t.ilan.id, baslik: t.ilan.baslik, cikis: t.ilan.cikis_sehri, varis: t.ilan.varis_sehri,
      yuk_turu: t.ilan.yuk_turu, tonaj: Number(t.ilan.tonaj), teslim_tarihi: t.ilan.teslim_tarihi,
      durum: t.durum, baslangic_tarihi: t.baslangic_tarihi, teslim_edildi_tarihi: t.teslim_tarihi,
      arac: t.atamalar.find(a => a.arac)?.arac ?? null,
      surucu: (() => { const s = t.atamalar.find(a => a.surucu)?.surucu; return s ? `${s.ad} ${s.soyad}` : null; })()
    }));
  }
}
