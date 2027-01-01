import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';

// İşverenin bir taşıyıcıyı incelemesi: genel bilgi, geçmiş işler, araçlar ve fotoğrafları.
// İletişim bilgisi (telefon/e-posta/adres), ücret ve müşteri adı paylaşılmaz; plaka kısmen gizlenir.
const plakaGizle = (p: string) => {
  const t = p.replace(/\s+/g, '');
  return t.length <= 4 ? '••••' : `${t.slice(0, 2)} ••• ${t.slice(-2)}`;
};

export class TasiyiciIncelemeService {
  static async incele(sirket_id: string) {
    const s = await db.sirket.findUnique({
      where: { id: sirket_id },
      include: {
        araclar: { where: { aktif: true }, orderBy: { olusturma_tarihi: 'asc' }, include: { fotograflar: { orderBy: { olusturma_tarihi: 'asc' }, select: { id: true } } } },
        uyeler: { where: { rol: 'sahip', aktif: true }, take: 1, include: { kullanici: { select: { ad: true, soyad: true, aktif: true, rol: true } } } }
      }
    });
    const sahip = s?.uyeler[0]?.kullanici;
    if (!s || !sahip || !sahip.aktif || sahip.rol !== 'tasiyici') throw new HttpError(404, 'Taşıyıcı bulunamadı.');

    const kabuller = await db.teklif.findMany({
      where: { sirket_id, durum: 'kabul_edildi', ilan: { durum: { in: ['eslesme', 'tamamlandi'] } } },
      select: { arac_id: true, ilan: { select: { durum: true, cikis_sehri: true, varis_sehri: true, yuk_turu: true, tonaj: true, teslim_tarihi: true } } },
      orderBy: { ilan: { teslim_tarihi: 'desc' } }
    });
    const tamamlanan = kabuller.filter(k => k.ilan.durum === 'tamamlandi');
    const isteOlanlar = new Set(kabuller.filter(k => k.ilan.durum === 'eslesme' && k.arac_id).map(k => k.arac_id as string));

    const [puanSayisi, yorumlar] = await Promise.all([
      db.degerlendirme.count({ where: { sirket_id } }),
      db.degerlendirme.findMany({ where: { sirket_id, yorum: { not: null } }, orderBy: { tarih: 'desc' }, take: 5, select: { puan: true, yorum: true, tarih: true } })
    ]);
    const kurumsal = s.tur === 'kurumsal';

    return {
      bilgi: {
        sirket_id: s.id, ad: kurumsal ? s.unvan : `${sahip.ad} ${sahip.soyad.charAt(0)}.`, tur: s.tur, onayli: s.onaylandi,
        sehir: s.sehir, ortalama_puan: Number(s.ortalama_puan), puan_sayisi: puanSayisi, deneyim_yili: s.deneyim_yili,
        yuk_turleri: s.yuk_turleri, hakkinda: s.hakkinda, uyelik_yili: s.olusturma_tarihi.getFullYear(),
        tamamlanan_is: tamamlanan.length, devam_eden_is: kabuller.length - tamamlanan.length
      },
      gecmis_isler: tamamlanan.slice(0, 20).map(k => ({
        cikis: k.ilan.cikis_sehri, varis: k.ilan.varis_sehri, yuk_turu: k.ilan.yuk_turu, tonaj: Number(k.ilan.tonaj), teslim_tarihi: k.ilan.teslim_tarihi
      })),
      araclar: s.araclar.map(a => ({
        id: a.id, plaka: plakaGizle(a.plaka), arac_turu: a.arac_turu, kapasite_ton: Number(a.kapasite_ton), marka: a.marka, model_yili: a.model_yili,
        onayli: a.onaylandi, durum: isteOlanlar.has(a.id) ? 'iste' : 'bosta', ariza_var: a.ariza_var, son_kontrol_tarihi: a.son_kontrol_tarihi,
        fotograflar: a.fotograflar.map(f => f.id)
      })),
      yorumlar
    };
  }
}
