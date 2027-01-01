import { tasimaGaranti } from './tasimaKayit.js';
import db from '../config/db.js';
import { Prisma } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { TasiyiciBelgeService } from './tasiyiciBelgeService.js';
import { SirketService } from './sirketService.js';
import { izinVarMi } from '../config/izinler.js';
import { teklifTarafindaMi, teklifTarafiKullanicilari } from './teklifTarafi.js';
import { TeklifBelgeService } from './teklifBelgeService.js';

const para = (d: Prisma.Decimal | number) =>
  Number(d).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export class TeklifService {

  // 1. Taşıyıcı teklif verir
  static async teklifVer(tasiyici_id: string, veri: {
    ilan_id: string;
    teklif_fiyat: number;
    tahmini_sure?: string;
    mesaj?: string;
  }) {
    if (!veri.ilan_id) throw new HttpError(400, 'İlan bilgisi eksik.');
    if (!Number.isFinite(veri.teklif_fiyat) || veri.teklif_fiyat <= 0) {
      throw new HttpError(400, 'Geçerli bir teklif fiyatı girin.');
    }

    const ilan = await db.ilan.findUnique({ where: { id: veri.ilan_id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.durum !== 'aktif') throw new HttpError(400, 'Bu ilan artık teklif kabul etmiyor.');

    // Güvenilirlik: yalnızca belgeleri doğrulanmış (onaylı) taşıyıcılar teklif verebilir
    await TasiyiciBelgeService.onayiDogrula(tasiyici_id);
    if (ilan.isveren_id === tasiyici_id) throw new HttpError(400, 'Kendi ilanınıza teklif veremezsiniz.');

    // Teklif AKTİF ŞİRKET adına verilir (bireyselde kişinin kendi adına). Bir şirket bir ilana tek teklif verir;
    // aynı şirketin yetkili üyeleri aynı ilana ikinci teklif açamaz, mevcut teklifi güncelleyebilir.
    const uyelik = await SirketService.uyelikBul(tasiyici_id);
    const mevcut = await db.teklif.findFirst({
      where: { ilan_id: veri.ilan_id, OR: [{ tasiyici_id }, ...(uyelik ? [{ sirket_id: uyelik.sirket_id }] : [])] }
    });
    if (mevcut) {
      throw new HttpError(409, 'Bu ilana zaten teklif verdiniz. Mevcut teklifinizi güncelleyebilirsiniz.');
    }

    const tasiyici = await db.kullanici.findUnique({
      where: { id: tasiyici_id },
      select: { ad: true, soyad: true }
    });

    // İşverenin istediği işe özel belgeler teklifle birlikte gelmelidir
    const sirketId = uyelik?.sirket_id ?? null;
    if ((ilan.istenen_belgeler ?? []).length > 0) {
      if (!sirketId) throw new HttpError(403, 'Şirket kaydınız bulunamadı; teklif verilemez.');
      const { eksik } = await TeklifBelgeService.eksikleriBul(db, ilan, sirketId);
      if (eksik.length > 0) throw new HttpError(400, `Bu ilan için şu belgeler istenmektedir, önce yükleyin: ${eksik.join(', ')}.`);
    }

    return db.$transaction(async (tx) => {
      const teklif = await tx.teklif.create({
        data: {
          ilan_id: veri.ilan_id,
          tasiyici_id,
          sirket_id: uyelik?.sirket_id ?? null,
          teklif_fiyat: new Prisma.Decimal(veri.teklif_fiyat),
          tahmini_sure: veri.tahmini_sure?.trim() || 'Belirtilmedi',
          mesaj: veri.mesaj?.trim() || ''
        }
      });

      if (sirketId && (ilan.istenen_belgeler ?? []).length > 0) {
        const { taslaklar } = await TeklifBelgeService.eksikleriBul(tx, ilan, sirketId);
        await tx.belge.updateMany({ where: { id: { in: taslaklar.map(b => b.id) } }, data: { teklif_id: teklif.id } });
      }

      await BildirimService.olustur({
        kullanici_id: ilan.isveren_id,
        tip: 'yeni_teklif',
        baslik: 'Yeni teklif aldınız',
        mesaj: (uyelik?.sirket_tur === 'kurumsal'
          ? `${uyelik.unvan} (${tasiyici?.ad ?? ''} ${tasiyici?.soyad ?? ''}) "${ilan.baslik}" ilanınıza ₺${para(veri.teklif_fiyat)} teklif verdi.`
          : `${tasiyici?.ad ?? ''} ${tasiyici?.soyad ?? ''} "${ilan.baslik}" ilanınıza ₺${para(veri.teklif_fiyat)} teklif verdi.`).replace(/\s+/g, ' '),
        link: `/ilanlar/${ilan.id}`
      }, tx);

      return teklif;
    });
  }

  // 2. Taşıyıcı bekleyen teklifini günceller (fiyat değişirse log tutulur)
  static async teklifGuncelle(id: string, tasiyici_id: string, veri: {
    teklif_fiyat?: number;
    tahmini_sure?: string;
    mesaj?: string;
  }) {
    const teklif = await db.teklif.findUnique({ where: { id }, include: { ilan: true } });
    if (!teklif) throw new HttpError(404, 'Teklif bulunamadı.');
    if (!(await teklifTarafindaMi(tasiyici_id, teklif))) throw new HttpError(403, 'Bu teklif size ya da şirketinize ait değil veya yönetme yetkiniz yok.');
    if (teklif.durum !== 'beklemede') throw new HttpError(400, 'Sadece beklemedeki teklifler güncellenebilir.');
    if (teklif.ilan.durum !== 'aktif') throw new HttpError(400, 'Bu ilan artık aktif değil.');

    const yeniFiyat = veri.teklif_fiyat !== undefined ? Number(veri.teklif_fiyat) : undefined;
    if (yeniFiyat !== undefined && (!Number.isFinite(yeniFiyat) || yeniFiyat <= 0)) {
      throw new HttpError(400, 'Geçerli bir teklif fiyatı girin.');
    }

    return db.$transaction(async (tx) => {
      const fiyatDegisti = yeniFiyat !== undefined && !teklif.teklif_fiyat.equals(yeniFiyat);

      const guncel = await tx.teklif.update({
        where: { id },
        data: {
          ...(yeniFiyat !== undefined ? { teklif_fiyat: new Prisma.Decimal(yeniFiyat) } : {}),
          ...(veri.tahmini_sure !== undefined ? { tahmini_sure: veri.tahmini_sure.trim() || 'Belirtilmedi' } : {}),
          ...(veri.mesaj !== undefined ? { mesaj: veri.mesaj.trim() } : {})
        }
      });

      if (fiyatDegisti) {
        await tx.fiyatTeklifLog.create({
          data: {
            teklif_id: id,
            eski_fiyat: teklif.teklif_fiyat,
            yeni_fiyat: new Prisma.Decimal(yeniFiyat!)
          }
        });

        await BildirimService.olustur({
          kullanici_id: teklif.ilan.isveren_id,
          tip: 'teklif_guncellendi',
          baslik: 'Bir teklif güncellendi',
          mesaj: `"${teklif.ilan.baslik}" ilanınızdaki teklif ₺${para(teklif.teklif_fiyat)} → ₺${para(yeniFiyat!)} olarak güncellendi.`,
          link: `/ilanlar/${teklif.ilan_id}`
        }, tx);
      }

      return guncel;
    });
  }

  // 3. İlan sahibi, ilanına gelen teklifleri görür
  static async ilanTeklifleri(ilan_id: string, isveren_id: string) {
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu ilanın tekliflerini görme yetkiniz yok.');

    const liste = await db.teklif.findMany({
      where: { ilan_id },
      orderBy: [{ teklif_fiyat: 'asc' }, { olusturma_tarihi: 'asc' }],
      include: {
        sirket: { select: { unvan: true, tur: true, onaylandi: true, ortalama_puan: true } },
        tasiyici: {
          select: {
            id: true, ad: true, soyad: true, telefon: true,
            tasiyici_profil: {
              select: { arac_turu: true, kapasite_ton: true, ortalama_puan: true, deneyim_yili: true, onaylandi: true }
            }
          }
        },
        fiyat_loglari: { orderBy: { digistirme_tarihi: 'desc' } }
      }
    });
    const belgeler = await TeklifBelgeService.teklifBelgeleri(liste.map(t => t.id));
    return liste.map(t => ({ ...t, belgeler: belgeler.get(t.id) ?? [] }));
  }

  // 4. Taşıyıcı kendi tekliflerini görür
  static async benimTekliflerim(tasiyici_id: string) {
    // Şirket çalışanları şirketin işlerini görür: sahip/yönetici/operasyon hepsini, diğer roller kabul edilenleri.
    const uyelik = await SirketService.uyelikBul(tasiyici_id);
    // Şirket bağlamı AKTİF şirkettir; kişinin başka şirketler adına verdiği teklifler o şirketlere geçince görünür.
    const kosullar: Prisma.TeklifWhereInput[] = [];
    // Üyeliği olmayan (ayrılmış) kişi şirket adına girdiği teklifleri artık görmez; yalnızca şirketsiz eski kayıtları
    if (!uyelik) kosullar.push({ tasiyici_id, sirket_id: null });
    else if (izinVarMi(uyelik.sirket_rolu, 'teklif.ver')) kosullar.push({ sirket_id: uyelik.sirket_id });
    else kosullar.push({ sirket_id: uyelik.sirket_id, durum: 'kabul_edildi' });   // belge sorumlusu, filo yöneticisi: yalnızca kabul edilen işler
    return db.teklif.findMany({
      where: { OR: kosullar },
      orderBy: { olusturma_tarihi: 'desc' },
      include: {
        ilan: {
          select: {
            id: true, baslik: true, cikis_sehri: true, varis_sehri: true,
            durum: true, isveren_id: true, beklenen_fiyat: true
          }
        }
      }
    });
  }

  // 5. İşveren teklifi kabul eder:
  //    teklif kabul → diğer bekleyenler red → ilan eşleşme → anlaşma kaydı → bildirimler
  static async kabulEt(teklif_id: string, isveren_id: string) {
    return db.$transaction(async (tx) => {
      const teklif = await tx.teklif.findUnique({ where: { id: teklif_id }, include: { ilan: true } });
      if (!teklif) throw new HttpError(404, 'Teklif bulunamadı.');
      if (teklif.ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu teklifi kabul etme yetkiniz yok.');
      // Doğrudan istekte işverenin son onayı, taşıyıcı kabulünden sonra gelir; ondan önce onaylanamaz
      if (teklif.ilan.hedef_sirket_id && teklif.durum !== 'tasiyici_onayladi') throw new HttpError(400, 'Taşıyıcı isteği henüz kabul etmedi.');
      if (!teklif.ilan.hedef_sirket_id && teklif.durum !== 'beklemede') throw new HttpError(400, 'Bu teklif zaten sonuçlandırılmış.');

      // Aynı anda iki kabul olmasın diye durum koşullu güncelleme
      const ilanGuncel = await tx.ilan.updateMany({
        where: { id: teklif.ilan_id, durum: 'aktif' },
        data: { durum: 'eslesme' }
      });
      if (ilanGuncel.count === 0) throw new HttpError(400, 'Bu ilan için zaten bir teklif kabul edilmiş.');

      // Bireysel taşıyıcının tek aracı vardır: araç seçimi yoktur, iş otomatik o araca bağlanır; aynı anda tek işi olur.
      // Kurumsalda tek aktif ve onaylı araç varsa otomatik atanır; birden fazlaysa şirket aracı kendisi seçer.
      let otoArac: string | null = null;
      if (teklif.sirket_id) {
        const sirket = await tx.sirket.findUnique({ where: { id: teklif.sirket_id }, select: { tur: true } });
        const bireysel = sirket?.tur === 'bireysel';
        if (bireysel) {
          const devamEden = await tx.teklif.count({ where: { sirket_id: teklif.sirket_id, durum: 'kabul_edildi', ilan: { durum: 'eslesme' } } });
          if (devamEden > 0) throw new HttpError(400, 'Bu taşıyıcının devam eden başka bir işi var. İşi bitirmeden yeni iş kabul edemez.');
        }
        const aktifler = await tx.arac.findMany({ where: { sirket_id: teklif.sirket_id, aktif: true }, select: { id: true, onaylandi: true } });
        if (aktifler.length === 1 && (bireysel || aktifler[0].onaylandi)) {
          const mesgul = await tx.teklif.count({ where: { arac_id: aktifler[0].id, durum: 'kabul_edildi', ilan: { durum: 'eslesme' } } });
          if (mesgul === 0) otoArac = aktifler[0].id;
        }
      }

      const kabul = await tx.teklif.update({
        where: { id: teklif_id },
        data: { durum: 'kabul_edildi', ...(otoArac ? { arac_id: otoArac } : {}) }
      });

      // Taşıma kaydı (Shipment) ve ilk atama: kabul edilen tekliften doğar
      await tasimaGaranti(tx, kabul);

      const digerleri = await tx.teklif.findMany({
        where: { ilan_id: teklif.ilan_id, durum: 'beklemede', id: { not: teklif_id } },
        select: { id: true, tasiyici_id: true, sirket_id: true }
      });
      if (digerleri.length > 0) {
        await tx.teklif.updateMany({
          where: { id: { in: digerleri.map((t) => t.id) } },
          data: { durum: 'reddedildi' }
        });
      }

      await tx.anlasma.create({
        data: { ilan_id: teklif.ilan_id, teklif_id }
      });

      for (const alici of await teklifTarafiKullanicilari(teklif)) {
        await BildirimService.olustur({
          kullanici_id: alici,
          tip: 'teklif_kabul',
          baslik: 'Teklifiniz kabul edildi 🎉',
          mesaj: `"${teklif.ilan.baslik}" ilanı için ₺${para(teklif.teklif_fiyat)} teklifiniz kabul edildi.`,
          link: `/ilanlar/${teklif.ilan_id}`
        }, tx);
      }

      for (const diger of digerleri) {
        for (const alici of await teklifTarafiKullanicilari(diger)) {
          await BildirimService.olustur({
            kullanici_id: alici,
            tip: 'teklif_red',
            baslik: 'Teklifiniz reddedildi',
            mesaj: `"${teklif.ilan.baslik}" ilanı için başka bir teklif tercih edildi.`,
            link: `/ilanlar/${teklif.ilan_id}`
          }, tx);
        }
      }

      return kabul;
    });
  }

  // 6. İşveren teklifi reddeder
  static async reddet(teklif_id: string, isveren_id: string) {
    return db.$transaction(async (tx) => {
      const teklif = await tx.teklif.findUnique({ where: { id: teklif_id }, include: { ilan: true } });
      if (!teklif) throw new HttpError(404, 'Teklif bulunamadı.');
      if (teklif.ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu teklifi reddetme yetkiniz yok.');
      if (teklif.durum !== 'beklemede' && teklif.durum !== 'tasiyici_onayladi') throw new HttpError(400, 'Bu teklif zaten sonuçlandırılmış.');

      const red = await tx.teklif.update({
        where: { id: teklif_id },
        data: { durum: 'reddedildi' }
      });
      // Doğrudan istek işverence reddedilirse iş kapanır
      if (teklif.ilan.hedef_sirket_id) await tx.ilan.update({ where: { id: teklif.ilan_id }, data: { durum: 'iptal' } });

      for (const alici of await teklifTarafiKullanicilari(teklif)) {
        await BildirimService.olustur({
          kullanici_id: alici,
          tip: 'teklif_red',
          baslik: 'Teklifiniz reddedildi',
          mesaj: `"${teklif.ilan.baslik}" ilanı için verdiğiniz teklif reddedildi.`,
          link: `/ilanlar/${teklif.ilan_id}`
        }, tx);
      }

      return red;
    });
  }
}
