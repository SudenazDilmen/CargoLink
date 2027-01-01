import { tasimaGaranti, atamaYaz, tasimaDurumuOku } from './tasimaKayit.js';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { SirketService } from './sirketService.js';
import { kisaMetin, modelYiliDogrula } from '../utils/kurumsalKurali.js';
import { plakaNormalize, plakaGecerliMi } from '../utils/plaka.js';

const ARAC_TURLERI = ['Tir', 'Kamyonet', 'Kamyon', 'Frigorifik_Tir', 'Tenteli_Tir', 'Tanker', 'Lowbed'];

async function sirketBul(kullanici_id: string) {
  const u = await SirketService.uyelikBul(kullanici_id);
  if (!u) throw new HttpError(404, 'Bu hesaba bağlı bir şirket bulunamadı.');
  return u;
}

export class AracService {

  static async liste(kullanici_id: string) {
    const u = await sirketBul(kullanici_id);
    const araclar = await db.arac.findMany({
      where: { sirket_id: u.sirket_id },
      orderBy: { olusturma_tarihi: 'asc' },
      include: { teklifler: { where: { durum: 'kabul_edildi', ilan: { durum: 'eslesme' } }, select: { ilan: { select: { id: true, baslik: true } } } }, fotograflar: { orderBy: { olusturma_tarihi: 'asc' }, select: { id: true } } }
    });
    return araclar.map(a => {
      const aktif_isler = a.teklifler.map(t => t.ilan);
      // Araç durumu: pasif, belge onayı bekliyor, işte (devam eden işi var) ya da boşta
      const durum = !a.aktif ? 'pasif' : !a.onaylandi ? 'onay_bekliyor' : aktif_isler.length > 0 ? 'iste' : 'bosta';
      return {
        id: a.id, plaka: a.plaka, arac_turu: a.arac_turu, kapasite_ton: Number(a.kapasite_ton), marka: a.marka, model_yili: a.model_yili, notlar: a.notlar, aktif: a.aktif, onaylandi: a.onaylandi,
        aktif_isler, durum, fotograflar: a.fotograflar.map(f => f.id), ariza_var: a.ariza_var, ariza_notu: a.ariza_notu, son_kontrol_tarihi: a.son_kontrol_tarihi
      };
    });
  }

  static async olustur(kullanici_id: string, veri: Record<string, unknown>) {
    const u = await sirketBul(kullanici_id);
    const plaka = plakaNormalize(veri.plaka);
    const arac_turu = String(veri.arac_turu ?? '');
    const kapasite = Number(veri.kapasite_ton);

    if (!plakaGecerliMi(plaka)) throw new HttpError(400, 'Geçerli bir plaka girin (ör. 34 ABC 123).');
    if (!ARAC_TURLERI.includes(arac_turu)) throw new HttpError(400, 'Geçersiz araç türü.');
    if (!Number.isFinite(kapasite) || kapasite <= 0 || kapasite > 100) throw new HttpError(400, 'Kapasite 0 ile 100 ton arasında olmalıdır.');

    const var1 = await db.arac.findUnique({ where: { plaka } });
    const var2 = await db.tasiyiciProfil.findUnique({ where: { plaka } });
    if (var1 || var2) throw new HttpError(409, 'Bu plaka zaten kayıtlı.');

    const arac = await db.arac.create({
      data: {
        sirket_id: u.sirket_id, plaka, arac_turu: arac_turu as any, kapasite_ton: kapasite,
        marka: kisaMetin(veri.marka, 60, 'Marka'), model_yili: modelYiliDogrula(veri.model_yili), notlar: kisaMetin(veri.notlar, 500, 'Not')
      }
    });
    // Kurumsal profilde araç bilgisi yoktur; eşleştirme için en büyük kapasiteli aracın bilgisi profile yansıtılır
    if (u.sirket_tur === 'kurumsal') {
      const profil = await db.tasiyiciProfil.findUnique({ where: { kullanici_id } });
      if (profil && Number(profil.kapasite_ton) < kapasite) {
        await db.tasiyiciProfil.update({ where: { id: profil.id }, data: { kapasite_ton: kapasite, arac_turu: arac_turu as any } });
      }
    }
    return { id: arac.id, plaka: arac.plaka };
  }

  // Plaka değişmez (ruhsat belgesi plakaya bağlıdır). Tür, kapasite ve aktiflik güncellenebilir.
  static async guncelle(kullanici_id: string, arac_id: string, veri: Record<string, unknown>) {
    const u = await sirketBul(kullanici_id);
    const arac = await db.arac.findUnique({ where: { id: arac_id } });
    if (!arac || arac.sirket_id !== u.sirket_id) throw new HttpError(404, 'Araç bulunamadı.');

    const data: Record<string, unknown> = {};
    if (veri.arac_turu !== undefined) {
      if (!ARAC_TURLERI.includes(String(veri.arac_turu))) throw new HttpError(400, 'Geçersiz araç türü.');
      data.arac_turu = veri.arac_turu;
    }
    if (veri.kapasite_ton !== undefined) {
      const k = Number(veri.kapasite_ton);
      if (!Number.isFinite(k) || k <= 0 || k > 100) throw new HttpError(400, 'Kapasite 0 ile 100 ton arasında olmalıdır.');
      data.kapasite_ton = k;
    }
    if (veri.marka !== undefined) data.marka = kisaMetin(veri.marka, 60, 'Marka');
    if (veri.model_yili !== undefined) data.model_yili = modelYiliDogrula(veri.model_yili);
    if (veri.notlar !== undefined) data.notlar = kisaMetin(veri.notlar, 500, 'Not');
    if (veri.aktif !== undefined) {
      if (typeof veri.aktif !== 'boolean') throw new HttpError(400, 'Geçersiz değer.');
      if (veri.aktif === false) {
        const isVar = await db.teklif.count({ where: { arac_id, durum: 'kabul_edildi', ilan: { durum: 'eslesme' } } });
        if (isVar > 0) throw new HttpError(400, 'Devam eden işi olan araç pasife alınamaz.');
      }
      data.aktif = veri.aktif;
    }
    // Arıza kontrol bilgisi: taşıyıcının beyanıdır (sistem doğrulamaz)
    if (veri.ariza_var !== undefined) {
      if (typeof veri.ariza_var !== 'boolean') throw new HttpError(400, 'Geçersiz arıza değeri.');
      data.ariza_var = veri.ariza_var;
      if (veri.ariza_var === false) data.ariza_notu = null;
    }
    if (veri.ariza_notu !== undefined && veri.ariza_var !== false) data.ariza_notu = kisaMetin(veri.ariza_notu, 500, 'Arıza notu');
    if (veri.son_kontrol_tarihi !== undefined) {
      if (veri.son_kontrol_tarihi === null || veri.son_kontrol_tarihi === '') data.son_kontrol_tarihi = null;
      else {
        const d = new Date(String(veri.son_kontrol_tarihi));
        if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 86_400_000) throw new HttpError(400, 'Son kontrol tarihi geçerli ve gelecekte olmayan bir tarih olmalı.');
        data.son_kontrol_tarihi = d;
      }
    }
    if (Object.keys(data).length === 0) throw new HttpError(400, 'Güncellenecek alan yok.');
    await db.arac.update({ where: { id: arac_id }, data });
    return { id: arac_id };
  }

  // İlan için atama durumu: atanan araç ve seçilebilir araçlar (yalnızca kurumsal şirketler)
  static async ilanAtama(kullanici_id: string, ilan_id: string) {
    const u = await sirketBul(kullanici_id);
    const teklif = await db.teklif.findFirst({
      where: { ilan_id, durum: 'kabul_edildi', sirket_id: u.sirket_id },
      include: {
        arac: { select: { id: true, plaka: true, arac_turu: true } },
        ilan: { select: { durum: true, tasima_durumu: true } }
      }
    });
    if (!teklif) throw new HttpError(404, 'Bu işe ait şirketinize bağlı kabul edilmiş teklif bulunamadı.');

    const araclar = await db.arac.findMany({
      where: { sirket_id: u.sirket_id, aktif: true, onaylandi: true },
      orderBy: { olusturma_tarihi: 'asc' },
      include: { teklifler: { where: { durum: 'kabul_edildi', ilan: { durum: 'eslesme' }, ilan_id: { not: ilan_id } }, select: { id: true } } }
    });
    const asama = await tasimaDurumuOku({ id: ilan_id, tasima_durumu: teklif.ilan.tasima_durumu });
    const degistirilebilir = teklif.ilan.durum === 'eslesme' && ['yukleme_bekleniyor', 'yukleniyor'].includes(asama);
    return {
      bireysel: u.sirket_tur === 'bireysel',
      atanan: teklif.arac,
      degistirilebilir,
      secilebilir: araclar.map(a => ({ id: a.id, plaka: a.plaka, arac_turu: a.arac_turu, kapasite_ton: Number(a.kapasite_ton), baska_isi_var: a.teklifler.length > 0 }))
    };
  }

  static async ata(kullanici_id: string, ilan_id: string, arac_id: unknown) {
    const u = await sirketBul(kullanici_id);
    if (u.sirket_tur === 'bireysel') throw new HttpError(400, 'Bireysel taşıyıcıda işi kendi aracınız yürütür; araç seçimi yoktur.');
    if (typeof arac_id !== 'string' || !arac_id) throw new HttpError(400, 'Araç seçilmedi.');

    const teklif = await db.teklif.findFirst({
      where: { ilan_id, durum: 'kabul_edildi', sirket_id: u.sirket_id },
      include: { ilan: true }
    });
    if (!teklif) throw new HttpError(404, 'Bu işe ait şirketinize bağlı kabul edilmiş teklif bulunamadı.');
    if (teklif.ilan.durum !== 'eslesme') throw new HttpError(400, 'Araç yalnızca devam eden işlere atanabilir.');
    if (!['yukleme_bekleniyor', 'yukleniyor'].includes(await tasimaDurumuOku(teklif.ilan))) throw new HttpError(400, 'Taşıma başladıktan sonra araç değiştirilemez.');

    const arac = await db.arac.findUnique({ where: { id: arac_id } });
    if (!arac || arac.sirket_id !== u.sirket_id || !arac.aktif) throw new HttpError(404, 'Araç bulunamadı.');
    if (!arac.onaylandi) throw new HttpError(400, 'Bu aracın ruhsat, sigorta ve muayene belgeleri henüz onaylanmamış.');
    if (teklif.ilan.tonaj && Number(teklif.ilan.tonaj) > Number(arac.kapasite_ton)) {
      throw new HttpError(400, `Aracın kapasitesi (${Number(arac.kapasite_ton)} ton) yükün tonajından (${Number(teklif.ilan.tonaj)} ton) az.`);
    }

    const mesgul = await db.teklif.findFirst({
      where: { arac_id: arac.id, durum: 'kabul_edildi', ilan_id: { not: ilan_id }, ilan: { durum: 'eslesme' } },
      include: { ilan: { select: { baslik: true } } }
    });
    if (mesgul) throw new HttpError(400, `Bu araç başka bir işte ("${mesgul.ilan.baslik}"). O iş tamamlanmadan atanamaz.`);

    await db.$transaction(async (tx) => {
      await tx.teklif.update({ where: { id: teklif.id }, data: { arac_id: arac.id } });
      const tasima = await tasimaGaranti(tx, teklif);
      await atamaYaz(tx, tasima.id, { arac_id: arac.id }, kullanici_id, 'Araç atandı');
    });
    await BildirimService.olustur({
      kullanici_id: teklif.ilan.isveren_id, tip: 'arac_atandi', baslik: 'Araç atandı',
      mesaj: `"${teklif.ilan.baslik}" işi için ${arac.plaka} plakalı araç atandı.`, link: `/ilanlar/${ilan_id}`
    });
    return { arac_id: arac.id, plaka: arac.plaka };
  }
}
