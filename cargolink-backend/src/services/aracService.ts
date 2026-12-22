import { tasimaGaranti, atamaYaz, tasimaDurumuOku } from './tasimaKayit.js';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { SirketService } from './sirketService.js';
import { kisiOnayHesapla } from './tasiyiciBelgeService.js';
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
      include: { teklifler: { where: { durum: 'kabul_edildi', ilan: { durum: 'eslesme' } }, select: { ilan: { select: { id: true, baslik: true } } } } }
    });
    return araclar.map(a => ({
      id: a.id, plaka: a.plaka, arac_turu: a.arac_turu, kapasite_ton: Number(a.kapasite_ton), marka: a.marka, model_yili: a.model_yili, notlar: a.notlar, aktif: a.aktif, onaylandi: a.onaylandi,
      aktif_isler: a.teklifler.map(t => t.ilan)
    }));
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
    if (Object.keys(data).length === 0) throw new HttpError(400, 'Güncellenecek alan yok.');
    await db.arac.update({ where: { id: arac_id }, data });
    return { id: arac_id };
  }

  // İlan için atama durumu: atanan araç ve seçilebilir araçlar
  static async ilanAtama(kullanici_id: string, ilan_id: string) {
    const u = await sirketBul(kullanici_id);
    const teklif = await db.teklif.findFirst({
      where: { ilan_id, durum: 'kabul_edildi', sirket_id: u.sirket_id },
      include: { arac: { select: { id: true, plaka: true, arac_turu: true } }, ilan: { select: { durum: true, tasima_durumu: true } } }
    });
    if (!teklif) throw new HttpError(404, 'Bu işe ait şirketinize bağlı kabul edilmiş teklif bulunamadı.');

    const araclar = await db.arac.findMany({
      where: { sirket_id: u.sirket_id, aktif: true, onaylandi: true },
      orderBy: { olusturma_tarihi: 'asc' },
      include: { teklifler: { where: { durum: 'kabul_edildi', ilan: { durum: 'eslesme' }, ilan_id: { not: ilan_id } }, select: { id: true } } }
    });
    const asama = await tasimaDurumuOku({ id: ilan_id, tasima_durumu: teklif.ilan.tasima_durumu });
    const degistirilebilir = teklif.ilan.durum === 'eslesme' && ['yukleme_bekleniyor', 'yukleniyor'].includes(asama);
    const suruculer = await db.sirketUyesi.findMany({
      where: { sirket_id: u.sirket_id, rol: 'surucu', aktif: true },
      include: { kullanici: { select: { id: true, ad: true, soyad: true } } },
      orderBy: { olusturma_tarihi: 'asc' }
    });
    const atananSurucu = teklif.surucu_id ? await db.kullanici.findUnique({ where: { id: teklif.surucu_id }, select: { id: true, ad: true, soyad: true } }) : null;
    const surucuListesi = await Promise.all(suruculer.map(async (x) => {
      const onay = await kisiOnayHesapla(x.kullanici.id);
      return { id: x.kullanici.id, ad: `${x.kullanici.ad} ${x.kullanici.soyad}`, onayli: onay.onayli, eksikler: onay.eksikler };
    }));
    return {
      atanan: teklif.arac,
      atanan_surucu: atananSurucu,
      suruculer: surucuListesi,
      degistirilebilir,
      secilebilir: araclar.map(a => ({ id: a.id, plaka: a.plaka, arac_turu: a.arac_turu, kapasite_ton: Number(a.kapasite_ton), baska_isi_var: a.teklifler.length > 0 }))
    };
  }

  static async ata(kullanici_id: string, ilan_id: string, arac_id: unknown) {
    const u = await sirketBul(kullanici_id);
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

  // İşe sürücü ata (boş gönderilirse atama kaldırılır)
  static async surucuAta(kullanici_id: string, ilan_id: string, surucu_id: unknown) {
    const u = await sirketBul(kullanici_id);
    const teklif = await db.teklif.findFirst({ where: { ilan_id, durum: 'kabul_edildi', sirket_id: u.sirket_id }, include: { ilan: true } });
    if (!teklif) throw new HttpError(404, 'Bu işe ait şirketinize bağlı kabul edilmiş teklif bulunamadı.');
    if (teklif.ilan.durum !== 'eslesme') throw new HttpError(400, 'Sürücü yalnızca devam eden işlere atanabilir.');
    if ((await tasimaDurumuOku(teklif.ilan)) === 'teslim_edildi') throw new HttpError(400, 'İş teslim edildi, sürücü değiştirilemez.');

    if (surucu_id === null || surucu_id === undefined || surucu_id === '') {
      await db.$transaction(async (tx) => {
        await tx.teklif.update({ where: { id: teklif.id }, data: { surucu_id: null } });
        const tasima = await tasimaGaranti(tx, teklif);
        await atamaYaz(tx, tasima.id, { surucu_id: null }, kullanici_id, 'Sürücü ataması kaldırıldı');
      });
      return { surucu_id: null };
    }
    if (typeof surucu_id !== 'string') throw new HttpError(400, 'Geçersiz sürücü.');
    const uye = await db.sirketUyesi.findFirst({ where: { sirket_id: u.sirket_id, kullanici_id: surucu_id, rol: 'surucu', aktif: true } });
    if (!uye) throw new HttpError(404, 'Sürücü bulunamadı.');

    // Güvenilirlik: sürücünün kişisel zorunlu belgeleri (ehliyet, SRC…) onaylı olmalı
    const onay = await kisiOnayHesapla(surucu_id);
    if (!onay.onayli) throw new HttpError(400, `Bu sürücünün zorunlu belgeleri onaylı değil (${onay.eksikler.join(', ')}). Belgeler onaylanmadan iş atanamaz.`);

    await db.$transaction(async (tx) => {
      await tx.teklif.update({ where: { id: teklif.id }, data: { surucu_id } });
      const tasima = await tasimaGaranti(tx, teklif);
      await atamaYaz(tx, tasima.id, { surucu_id }, kullanici_id, 'Sürücü atandı');
    });
    await BildirimService.olustur({
      kullanici_id: surucu_id, tip: 'gorev_atandi', baslik: 'Yeni görev atandı',
      mesaj: `"${teklif.ilan.baslik}" (${teklif.ilan.cikis_sehri} → ${teklif.ilan.varis_sehri}) işi size atandı.`, link: `/ilanlar/${ilan_id}`
    });
    return { surucu_id };
  }

  // Sürücünün kendisine atanan işler
  static async gorevlerim(kullanici_id: string) {
    const teklifler = await db.teklif.findMany({
      where: { surucu_id: kullanici_id, durum: 'kabul_edildi', ilan: { durum: { in: ['eslesme', 'tamamlandi'] } } },
      orderBy: { olusturma_tarihi: 'desc' },
      include: {
        ilan: { select: { id: true, baslik: true, cikis_sehri: true, varis_sehri: true, yuk_turu: true, tonaj: true, teslim_tarihi: true, durum: true, tasima_durumu: true, tasima: { select: { durum: true } } } },
        arac: { select: { plaka: true, arac_turu: true } }
      }
    });
    const onay = await kisiOnayHesapla(kullanici_id);
    const gorevler = teklifler.map(t => ({
      ilan_id: t.ilan.id, baslik: t.ilan.baslik, cikis: t.ilan.cikis_sehri, varis: t.ilan.varis_sehri, yuk_turu: t.ilan.yuk_turu,
      tonaj: Number(t.ilan.tonaj), teslim_tarihi: t.ilan.teslim_tarihi, ilan_durum: t.ilan.durum, tasima_durumu: t.ilan.tasima?.durum ?? t.ilan.tasima_durumu, arac: t.arac
    }));
    return { belge_onayli: onay.onayli, eksikler: onay.eksikler, gorevler };
  }
}
