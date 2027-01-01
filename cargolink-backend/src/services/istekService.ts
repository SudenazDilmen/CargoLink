import { Prisma } from '@prisma/client';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { SirketService } from './sirketService.js';
import { TeklifBelgeService, istenenTurler } from './teklifBelgeService.js';
import { teklifTarafindaMi, teklifTarafiKullanicilari } from './teklifTarafi.js';
import { izinVarMi } from '../config/izinler.js';
import { kuralBul } from '../config/belgeKurallari.js';
import { sehirBul } from '../utils/sehirler.js';

// Doğrudan iş isteği: işveren ilan yayınlamaz; uygun taşıyıcıyı seçip iş bilgileriyle birlikte ona istek gönderir.
// Akış: istek (beklemede) → taşıyıcı belgeleri görür, işverenle yazışır → taşıyıcı kabul eder (tasiyici_onayladi)
//       → işveren son onayı verir (kabul_edildi, iş başlar). Altyapı ilan + teklif kayıtlarıdır; ilan yalnızca hedef
//       taşıyıcıya açıktır (hedef_sirket_id), herkese açık listede görünmez.

const sahibiBul = async (sirket_id: string) => {
  const u = await db.sirketUyesi.findFirst({ where: { sirket_id, aktif: true, rol: 'sahip' }, select: { kullanici_id: true } });
  return u?.kullanici_id ?? null;
};

type IstekGovdesi = {
  sirket_id: string; baslik: string; aciklama?: string; cikis_sehri: string; varis_sehri: string; yuk_turu: string; tonaj: number;
  beklenen_fiyat: number; yukleme_tarihi: string; teslim_tarihi: string; acil_mi?: boolean; esya_ozelligi?: string; istenen_belgeler?: string[];
};

const ETIKET: Record<string, string> = { beklemede: 'Yanıt bekliyor', tasiyici_onayladi: 'İşveren onayı bekliyor', kabul_edildi: 'Kabul edildi', reddedildi: 'Reddedildi' };

function ozet(t: any) {
  const ilan = t.ilan;
  return {
    teklif_id: t.id, ilan_id: ilan.id, durum: t.durum, durum_etiket: ETIKET[t.durum] ?? t.durum, ilan_durum: ilan.durum, tasima_durumu: ilan.tasima_durumu,
    baslik: ilan.baslik, aciklama: ilan.aciklama, cikis_sehri: ilan.cikis_sehri, varis_sehri: ilan.varis_sehri, yuk_turu: ilan.yuk_turu,
    tonaj: Number(ilan.tonaj), fiyat: Number(t.teklif_fiyat), yukleme_tarihi: ilan.yukleme_tarihi, teslim_tarihi: ilan.teslim_tarihi,
    acil_mi: ilan.acil_mi, esya_ozelligi: ilan.esya_ozelligi, istenen_belgeler: istenenTurler(ilan).map((tur) => ({ tur, etiket: kuralBul(tur)?.etiket ?? tur })),
    olusturma_tarihi: t.olusturma_tarihi
  };
}

const ILAN_INCLUDE = { ilan: { include: { isveren: { select: { id: true, ad: true, soyad: true } } } }, sirket: { select: { id: true, unvan: true, tur: true } }, tasiyici: { select: { id: true, ad: true, soyad: true } } };

export class IstekService {

  static async gonder(isveren_id: string, g: IstekGovdesi) {
    cikisVarisDogrula(g);
    const sirket = await db.sirket.findUnique({ where: { id: g.sirket_id }, select: { id: true, unvan: true, tur: true } });
    if (!sirket) throw new HttpError(404, 'Taşıyıcı bulunamadı.');
    const tasiyici_id = await sahibiBul(sirket.id);
    if (!tasiyici_id) throw new HttpError(404, 'Taşıyıcı bulunamadı.');
    if (tasiyici_id === isveren_id) throw new HttpError(400, 'Kendinize istek gönderemezsiniz.');

    // Aynı işveren aynı taşıyıcıya aynı güzergâh ve tarih için yinelenen bekleyen istek açamaz
    const yinelenen = await db.ilan.findFirst({
      where: { isveren_id, hedef_sirket_id: sirket.id, cikis_sehri: g.cikis_sehri, varis_sehri: g.varis_sehri, yukleme_tarihi: new Date(g.yukleme_tarihi), durum: 'aktif' }, select: { id: true }
    });
    if (yinelenen) throw new HttpError(409, 'Bu taşıyıcıya aynı güzergâh ve tarih için zaten bir isteğiniz var.');

    const sonuc = await db.$transaction(async (tx) => {
      const ilan = await tx.ilan.create({
        data: {
          isveren_id, hedef_sirket_id: sirket.id, baslik: g.baslik, aciklama: g.aciklama ?? '', cikis_sehri: g.cikis_sehri, varis_sehri: g.varis_sehri,
          yuk_turu: g.yuk_turu, tonaj: new Prisma.Decimal(g.tonaj), beklenen_fiyat: new Prisma.Decimal(g.beklenen_fiyat),
          yukleme_tarihi: new Date(g.yukleme_tarihi), teslim_tarihi: new Date(g.teslim_tarihi), acil_mi: g.acil_mi ?? false,
          esya_ozelligi: g.esya_ozelligi || null, istenen_belgeler: (g.istenen_belgeler ?? []) as any
        }
      });
      const teklif = await tx.teklif.create({
        data: { ilan_id: ilan.id, tasiyici_id, sirket_id: sirket.id, teklif_fiyat: new Prisma.Decimal(g.beklenen_fiyat), tahmini_sure: 'İşveren isteği', mesaj: g.aciklama ?? '' }
      });
      for (const alici of await teklifTarafiKullanicilari(teklif)) {
        await BildirimService.olustur({
          kullanici_id: alici, tip: 'is_istegi', baslik: 'Yeni iş isteği',
          mesaj: `${g.cikis_sehri} → ${g.varis_sehri} güzergâhı için bir işveren size iş isteği gönderdi.`, link: `/istekler/${ilan.id}`
        }, tx);
      }
      return { ilan_id: ilan.id, teklif_id: teklif.id };
    });
    return sonuc;
  }

  // Taşıyıcı: kendisine (şirketine) gelen istekler
  static async gelen(kullanici_id: string) {
    const u = await SirketService.uyelikBul(kullanici_id);
    if (!u) throw new HttpError(404, 'Bu hesaba bağlı bir şirket bulunamadı.');
    if (!izinVarMi(u.sirket_rolu, 'teklif.ver')) throw new HttpError(403, 'İstekleri görme yetkiniz yok.');
    const liste = await db.teklif.findMany({
      where: { sirket_id: u.sirket_id, ilan: { hedef_sirket_id: u.sirket_id } },
      include: ILAN_INCLUDE, orderBy: { olusturma_tarihi: 'desc' }, take: 200
    });
    const okunmamis = await db.mesaj.groupBy({
      by: ['ilan_id'], where: { alici_id: { in: liste.map((t) => t.tasiyici_id) }, ilan_id: { in: liste.map((t) => t.ilan_id) }, okundu: false }, _count: { _all: true }
    });
    return liste.map((t) => ({
      ...ozet(t), isveren: `${t.ilan.isveren.ad} ${t.ilan.isveren.soyad}`.trim(),
      okunmamis_mesaj: okunmamis.find((o) => o.ilan_id === t.ilan_id)?._count._all ?? 0
    }));
  }

  // İşveren: gönderdiği istekler
  static async gonderilen(isveren_id: string) {
    const liste = await db.teklif.findMany({
      where: { ilan: { isveren_id, hedef_sirket_id: { not: null } } }, include: ILAN_INCLUDE, orderBy: { olusturma_tarihi: 'desc' }, take: 200
    });
    const okunmamis = await db.mesaj.groupBy({ by: ['ilan_id'], where: { alici_id: isveren_id, okundu: false, ilan_id: { in: liste.map((t) => t.ilan_id) } }, _count: { _all: true } });
    return liste.map((t) => ({
      ...ozet(t), tasiyici: t.sirket?.tur === 'kurumsal' ? t.sirket.unvan : `${t.tasiyici.ad} ${t.tasiyici.soyad}`.trim(), tasiyici_id: t.tasiyici_id,
      okunmamis_mesaj: okunmamis.find((o) => o.ilan_id === t.ilan_id)?._count._all ?? 0
    }));
  }

  // İki taraf için ortak detay: iş bilgileri, taşıyıcının yüklediği belgeler, sohbet için karşı taraf anahtarı
  static async detay(ilan_id: string, kullanici_id: string) {
    const t = await db.teklif.findFirst({ where: { ilan_id, ilan: { hedef_sirket_id: { not: null } } }, include: ILAN_INCLUDE });
    if (!t) throw new HttpError(404, 'İstek bulunamadı.');
    const isverenMi = t.ilan.isveren_id === kullanici_id;
    if (!isverenMi && !(await teklifTarafindaMi(kullanici_id, t))) throw new HttpError(403, 'Bu isteği görme yetkiniz yok.');

    const belgeler = (await TeklifBelgeService.teklifBelgeleri([t.id])).get(t.id) ?? [];
    const eksik = istenenTurler(t.ilan).filter((tur) => !belgeler.some((b: any) => b.belge_turu === tur)).map((tur) => kuralBul(tur)?.etiket ?? tur);
    return {
      ...ozet(t), taraf: isverenMi ? 'isveren' : 'tasiyici',
      isveren: `${t.ilan.isveren.ad} ${t.ilan.isveren.soyad}`.trim(),
      tasiyici: t.sirket?.tur === 'kurumsal' ? t.sirket.unvan : `${t.tasiyici.ad} ${t.tasiyici.soyad}`.trim(),
      karsi_id: isverenMi ? t.tasiyici_id : t.ilan.isveren_id, // işveren tarafı sohbette taşıyıcıyı bu anahtarla çağırır
      belgeler, eksik_belgeler: eksik
    };
  }

  // Taşıyıcı isteği kabul eder; sonrasında işverenin son onayı beklenir
  static async kabul(teklif_id: string, kullanici_id: string) {
    const t = await this.tasiyiciIstegi(teklif_id, kullanici_id);
    if (t.durum !== 'beklemede') throw new HttpError(400, 'Bu istek için karar zaten verilmiş.');
    if (t.ilan.durum !== 'aktif') throw new HttpError(400, 'Bu istek artık geçerli değil.');

    const yuklu = (await TeklifBelgeService.teklifBelgeleri([t.id])).get(t.id) ?? [];
    const eksik = istenenTurler(t.ilan).filter((tur) => !yuklu.some((b: any) => b.belge_turu === tur)).map((tur) => kuralBul(tur)?.etiket ?? tur);
    if (eksik.length > 0) throw new HttpError(400, `İstenen belgeleri yüklemeden isteği kabul edemezsiniz: ${eksik.join(', ')}.`);

    if (t.sirket?.tur === 'bireysel') {
      const devam = await db.teklif.count({ where: { sirket_id: t.sirket_id, durum: 'kabul_edildi', ilan: { durum: 'eslesme' } } });
      if (devam > 0) throw new HttpError(400, 'Devam eden başka bir işiniz var. İşi bitirmeden yeni iş kabul edemezsiniz.');
    }

    const guncel = await db.teklif.updateMany({ where: { id: t.id, durum: 'beklemede' }, data: { durum: 'tasiyici_onayladi' } });
    if (guncel.count === 0) throw new HttpError(409, 'İstek bu sırada güncellendi, yenileyip tekrar deneyin.');
    await BildirimService.olustur({
      kullanici_id: t.ilan.isveren_id, tip: 'istek_kabul', baslik: 'Taşıyıcı isteğinizi kabul etti',
      mesaj: `"${t.ilan.baslik}" isteği taşıyıcı tarafından kabul edildi. İşi başlatmak için son onayı verin.`, link: `/istekler/${t.ilan_id}`
    });
    return { teklif_id: t.id, durum: 'tasiyici_onayladi' };
  }

  static async reddet(teklif_id: string, kullanici_id: string) {
    const t = await this.tasiyiciIstegi(teklif_id, kullanici_id);
    if (t.durum !== 'beklemede') throw new HttpError(400, 'Bu istek için karar zaten verilmiş.');
    await db.$transaction(async (tx) => {
      await tx.teklif.update({ where: { id: t.id }, data: { durum: 'reddedildi' } });
      await tx.ilan.update({ where: { id: t.ilan_id }, data: { durum: 'iptal' } });
      await BildirimService.olustur({
        kullanici_id: t.ilan.isveren_id, tip: 'istek_red', baslik: 'Taşıyıcı isteğinizi reddetti',
        mesaj: `"${t.ilan.baslik}" isteği taşıyıcı tarafından reddedildi.`, link: `/istekler/${t.ilan_id}`
      }, tx);
    });
    return { teklif_id: t.id, durum: 'reddedildi' };
  }

  private static async tasiyiciIstegi(teklif_id: string, kullanici_id: string) {
    const t = await db.teklif.findUnique({ where: { id: teklif_id }, include: { ilan: true, sirket: { select: { tur: true } } } });
    if (!t || !t.ilan.hedef_sirket_id || !t.sirket_id) throw new HttpError(404, 'İstek bulunamadı.');
    if (!(await teklifTarafindaMi(kullanici_id, t))) throw new HttpError(403, 'Bu isteğe karar verme yetkiniz yok.');
    return t;
  }
}

function cikisVarisDogrula(g: IstekGovdesi) {
  const c = sehirBul(g.cikis_sehri), v = sehirBul(g.varis_sehri);
  if (!c || !v) throw new HttpError(400, 'Çıkış ve varış şehri listedeki illerden olmalıdır.');
  if (c.ad === v.ad) throw new HttpError(400, 'Çıkış ve varış şehri farklı olmalıdır.');
  g.cikis_sehri = c.ad; g.varis_sehri = v.ad;
  if (new Date(g.yukleme_tarihi).getTime() < Date.now() - 86_400_000) throw new HttpError(400, 'Yükleme tarihi geçmişte olamaz.');
}
