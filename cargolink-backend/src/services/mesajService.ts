import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { teklifTarafindaMi, teklifTarafiKullanicilari } from './teklifTarafi.js';

const MAKS_UZUNLUK = 1000;

// Sohbet bir ilan çevresinde, ilan sahibi ile o ilana teklif vermiş bir taşıyıcı arasında geçer.
// Taraf hesabı tek yerde yapılır; böylece okuma ve yazma aynı kuralı kullanır.
async function tarafiBul(ilan_id: string, kullanici_id: string, karsi_id?: string) {
  const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
  if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');

  if (ilan.isveren_id === kullanici_id) {
    // İşveren: konuşacağı taşıyıcıyı belirtmeli ve o taşıyıcı teklif vermiş olmalı
    if (!karsi_id) throw new HttpError(400, 'Mesajlaşmak istediğiniz taşıyıcı belirtilmelidir.');
    const teklif = await db.teklif.findFirst({ where: { ilan_id, tasiyici_id: karsi_id } });
    if (!teklif) throw new HttpError(403, 'Bu taşıyıcı ilanınıza teklif vermediği için mesajlaşamazsınız.');
    return { ilan, tasiyici_id: karsi_id, sirket_id: teklif.sirket_id, teklif, isveren_id: ilan.isveren_id, gonderen_isveren: true };
  }

  // Taşıyıcı tarafı: yazışma TEKLİFE (dolayısıyla şirkete) bağlıdır. Teklifi veren kişi ya da teklifin şirketinde teklif
  // yetkisi olan herhangi bir üye (sahip/yönetici/operasyon) şirket adına yazışabilir; sohbet anahtarı teklifi giren kişidir.
  const adaylar = await db.teklif.findMany({ where: { ilan_id } });
  let teklif = null;
  for (const t of adaylar) { if (await teklifTarafindaMi(kullanici_id, t)) { teklif = t; break; } }
  if (!teklif) throw new HttpError(403, 'Mesajlaşmak için önce bu ilana teklif vermelisiniz.');
  return { ilan, tasiyici_id: teklif.tasiyici_id, sirket_id: teklif.sirket_id, teklif, isveren_id: ilan.isveren_id, gonderen_isveren: false };
}

function sohbetFiltresi(ilan_id: string, isveren_id: string, tasiyici_id: string) {
  return {
    ilan_id,
    OR: [
      { gonderen_id: isveren_id, alici_id: tasiyici_id },
      { gonderen_id: tasiyici_id, alici_id: isveren_id }
    ]
  };
}

export class MesajService {

  // Sohbetin mesajlarını getirir ve bana gelenleri okundu yapar
  static async mesajlar(ilan_id: string, kullanici_id: string, karsi_id?: string) {
    const t = await tarafiBul(ilan_id, kullanici_id, karsi_id);
    const where = sohbetFiltresi(ilan_id, t.isveren_id, t.tasiyici_id);

    // Şirket tarafı tek bir kutudur: bana (ya da şirketime) gelenler okundu olur
    const benimTarafimId = t.gonderen_isveren ? t.isveren_id : t.tasiyici_id;
    await db.mesaj.updateMany({
      where: { ...where, alici_id: benimTarafimId, okundu: false },
      data: { okundu: true }
    });

    const liste = await db.mesaj.findMany({
      where,
      orderBy: { gonderim_tarihi: 'asc' },
      take: 200,
      include: { yazan: { select: { ad: true, soyad: true } } }
    });

    return liste.map((m) => ({
      id: m.id,
      mesaj_metni: m.mesaj_metni,
      gonderim_tarihi: m.gonderim_tarihi,
      benim: m.gonderen_id === benimTarafimId,                 // şirket tarafının mesajları şirket üyeleri için "benim"
      yazan: m.yazan ? `${m.yazan.ad} ${m.yazan.soyad}` : null, // şirket adına kimin yazdığı
      okundu: m.okundu
    }));
  }

  static async gonder(ilan_id: string, kullanici_id: string, metin: unknown, karsi_id?: string) {
    const mesaj_metni = typeof metin === 'string' ? metin.trim() : '';
    if (!mesaj_metni) throw new HttpError(400, 'Mesaj boş olamaz.');
    if (mesaj_metni.length > MAKS_UZUNLUK) throw new HttpError(400, `Mesaj en fazla ${MAKS_UZUNLUK} karakter olabilir.`);

    const t = await tarafiBul(ilan_id, kullanici_id, karsi_id);
    if (t.ilan.durum === 'iptal') throw new HttpError(400, 'İptal edilen ilan için mesajlaşılamaz.');

    const alici_id = t.gonderen_isveren ? t.tasiyici_id : t.isveren_id;

    // gonderen_id sohbet anahtarıdır (taşıyıcı tarafında teklifi giren kişi); gerçek yazar yazan_id'de, şirket sirket_id'de
    const gonderen_id = t.gonderen_isveren ? kullanici_id : t.tasiyici_id;
    const kayit = await db.mesaj.create({
      data: { ilan_id, gonderen_id, alici_id, mesaj_metni, yazan_id: kullanici_id, sirket_id: t.sirket_id }
    });

    // Bildirim şişmesin: aynı ilan için okunmamış bir "yeni_mesaj" bildirimi varsa yenisini açmayız.
    // Alıcı taşıyıcı tarafıysa şirketin teklif yetkilileri (yazan hariç) bilgilendirilir.
    const link = `/ilanlar/${ilan_id}`;
    const alicilar = t.gonderen_isveren ? await teklifTarafiKullanicilari(t.teklif) : [alici_id];
    const gonderen = await db.kullanici.findUnique({ where: { id: kullanici_id }, select: { ad: true, soyad: true } });
    for (const hedef of alicilar.filter(x => x !== kullanici_id)) {
      const bekleyen = await db.bildirim.findFirst({ where: { kullanici_id: hedef, tip: 'yeni_mesaj', link, okundu: false } });
      if (bekleyen) continue;
      await BildirimService.olustur({
        kullanici_id: hedef,
        tip: 'yeni_mesaj',
        baslik: 'Yeni mesajınız var',
        mesaj: `${gonderen?.ad ?? ''} ${gonderen?.soyad ?? ''} "${t.ilan.baslik}" ilanı hakkında size mesaj gönderdi.`.trim(),
        link
      });
    }

    return {
      id: kayit.id,
      mesaj_metni: kayit.mesaj_metni,
      gonderim_tarihi: kayit.gonderim_tarihi,
      benim: true,
      yazan: gonderen ? `${gonderen.ad} ${gonderen.soyad}` : null,
      okundu: false
    };
  }

  // İşveren: ilanına teklif veren taşıyıcılar, son mesaj ve okunmamış sayısıyla
  static async konusmalar(ilan_id: string, isveren_id: string) {
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu ilanın konuşmalarını görme yetkiniz yok.');

    const teklifler = await db.teklif.findMany({
      where: { ilan_id },
      include: { tasiyici: { select: { id: true, ad: true, soyad: true } }, sirket: { select: { unvan: true, tur: true } } },
      orderBy: { olusturma_tarihi: 'asc' }
    });

    const sonuc = [];
    for (const t of teklifler) {
      const where = sohbetFiltresi(ilan_id, isveren_id, t.tasiyici_id);
      const [son, okunmamis] = await Promise.all([
        db.mesaj.findFirst({ where, orderBy: { gonderim_tarihi: 'desc' } }),
        db.mesaj.count({ where: { ...where, alici_id: isveren_id, okundu: false } })
      ]);
      sonuc.push({
        tasiyici: t.tasiyici,
        sirket: t.sirket && t.sirket.tur === 'kurumsal' ? t.sirket.unvan : null,
        son_mesaj: son ? son.mesaj_metni : null,
        son_tarih: son ? son.gonderim_tarihi : null,
        okunmamis
      });
    }

    // Mesajı olanlar en son yazışmaya göre üstte
    sonuc.sort((a, b) => (b.son_tarih?.getTime() ?? 0) - (a.son_tarih?.getTime() ?? 0));
    return sonuc;
  }
}
