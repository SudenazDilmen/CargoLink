import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { sehirBul, yolKm, ORTALAMA_HIZ } from '../utils/sehirler.js';
import { SirketService } from './sirketService.js';
import { SAPMA_ESIK_KM, GUNCEL_SANIYE, GECERLI_SAAT } from './takipService.js';
import { dogruyaUzaklikKm } from '../utils/cografya.js';

const ETIKET: Record<string, string> = {
  yukleme_bekleniyor: 'Yükleme bekleniyor', yukleniyor: 'Yükleniyor', tasima_basladi: 'Taşıma başladı',
  yolda: 'Yolda', teslimat_noktasinda: 'Teslimat noktasına ulaştı', teslim_edildi: 'Teslim edildi'
};

export class FiloService {

  // Şirketin tüm aktif araçları, devam eden işleri ve son konumları (tek harita için)
  static async durum(kullanici_id: string) {
    const u = await SirketService.uyelikBul(kullanici_id);
    if (!u) throw new HttpError(404, 'Bu hesaba bağlı bir şirket bulunamadı.');

    const araclar = await db.arac.findMany({
      where: { sirket_id: u.sirket_id, aktif: true },
      orderBy: { olusturma_tarihi: 'asc' },
      include: {
        teklifler: {
          where: { durum: 'kabul_edildi', ilan: { durum: 'eslesme' } },
          include: { ilan: { include: { tasima: { select: { durum: true } } } }, tasiyici: { select: { ad: true, soyad: true } } },
          orderBy: { olusturma_tarihi: 'desc' }
        }
      }
    });

    const sinir = new Date(Date.now() - GECERLI_SAAT * 60 * 60 * 1000);
    const sonuc = [];
    for (const a of araclar) {
      const son = await db.aracKonum.findFirst({
        where: { arac_id: a.id, guncelleme_tarihi: { gte: sinir } }, orderBy: { guncelleme_tarihi: 'desc' }
      });
      const saniye = son ? Math.max(0, Math.round((Date.now() - son.guncelleme_tarihi.getTime()) / 1000)) : null;
      const konum = son ? { enlem: son.enlem, boylam: son.boylam, saniye_once: saniye!, guncel: saniye! <= GUNCEL_SANIYE } : null;

      const teklif = a.teklifler[0] ?? null;   // aracın güncel işi
      let is = null;
      if (teklif) {
        const ilan = teklif.ilan;
        const asama = ilan.tasima?.durum ?? ilan.tasima_durumu;   // asıl kaynak: Tasima kaydı
        const cikis = sehirBul(ilan.cikis_sehri);
        const varis = sehirBul(ilan.varis_sehri);
        let mesafe = null;
        let sapma = null;
        if (cikis && varis) {
          const toplam = cikis === varis ? 0 : yolKm(cikis, varis);
          const kalan = konum ? Math.min(toplam, yolKm(konum, varis)) : toplam;
          mesafe = {
            toplam_km: toplam, kalan_km: kalan, kalan_saat: Math.round((kalan / ORTALAMA_HIZ) * 10) / 10,
            ilerleme_yuzde: toplam > 0 ? Math.max(0, Math.min(100, Math.round((1 - kalan / toplam) * 100))) : 100
          };
          if (konum && cikis !== varis) {
            const km = Math.round(dogruyaUzaklikKm(konum, cikis, varis));
            sapma = { sapma_km: km, sapti: km > SAPMA_ESIK_KM };
          }
        }
        is = {
          ilan_id: ilan.id, baslik: ilan.baslik, yuk_turu: ilan.yuk_turu, tonaj: Number(ilan.tonaj),
          cikis: cikis ? { ad: cikis.ad, enlem: cikis.enlem, boylam: cikis.boylam } : null,
          varis: varis ? { ad: varis.ad, enlem: varis.enlem, boylam: varis.boylam } : null,
          tasima_durumu: asama, tasima_etiket: ETIKET[asama], mesafe, sapma,
          teklif_veren: `${teklif.tasiyici.ad} ${teklif.tasiyici.soyad}`,
          diger_is_sayisi: a.teklifler.length - 1
        };
      }

      sonuc.push({
        id: a.id, plaka: a.plaka, arac_turu: a.arac_turu, kapasite_ton: Number(a.kapasite_ton), onaylandi: a.onaylandi,
        konum, is, durum: is ? (is.sapma?.sapti ? 'sapma' : 'yolda') : 'bosta'
      });
    }

    // Kabul edilmiş ama henüz araç atanmamış işler (şirketin yapacağı bir iş var)
    const atanmamis = await db.teklif.findMany({
      where: { sirket_id: u.sirket_id, durum: 'kabul_edildi', arac_id: null, ilan: { durum: 'eslesme' } },
      include: { ilan: { select: { id: true, baslik: true, cikis_sehri: true, varis_sehri: true } } }
    });

    return {
      sirket: { id: u.sirket_id, unvan: u.unvan },
      araclar: sonuc,
      atanmamis_isler: atanmamis.map(t => ({ ilan_id: t.ilan.id, baslik: t.ilan.baslik, cikis: t.ilan.cikis_sehri, varis: t.ilan.varis_sehri })),
      ozet: {
        toplam: sonuc.length,
        yolda: sonuc.filter(x => x.durum === 'yolda').length,
        sapma: sonuc.filter(x => x.durum === 'sapma').length,
        bosta: sonuc.filter(x => x.durum === 'bosta').length
      }
    };
  }
}
