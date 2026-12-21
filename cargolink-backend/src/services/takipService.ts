import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { sehirBul, yolKm, ORTALAMA_HIZ } from '../utils/sehirler.js';
import { dogruyaUzaklikKm } from '../utils/cografya.js';
import { BildirimService } from './bildirimService.js';
import { BelgeService } from './belgeService.js';
import { tasimaErisimi } from './tasimaYetki.js';
import type { TasimaDurumu } from '@prisma/client';
import { konumKaydiGerekliMi } from '../utils/atamaKurali.js';

export const GUNCEL_SANIYE = 120;          // bu süreden yeni konum "canlı" sayılır
export const GECERLI_SAAT = 24;            // bundan eski konum hiç gösterilmez
const ARDISIK_GUNCELLEME_DAKIKA = 10; // bu süre içindeki konum satırı güncellenir, yeni satır açılmaz

export const SAPMA_ESIK_KM = 50;          // güzergâh doğrusundan bu kadar uzaklaşma "sapma" sayılır
const SAPMA_BILDIRIM_ARASI_DK = 30; // aynı sapma için tekrar bildirim aralığı
const VARIS_YAKIN_KM = 5;           // varışa bu kadar yaklaşınca "teslimat noktasında" olur

export const TASIMA_ASAMALARI: TasimaDurumu[] = [
  'yukleme_bekleniyor', 'yukleniyor', 'tasima_basladi', 'yolda', 'teslimat_noktasinda', 'teslim_edildi'
];

const ASAMA_ETIKET: Record<TasimaDurumu, string> = {
  yukleme_bekleniyor: 'Yükleme bekleniyor',
  yukleniyor: 'Yükleniyor',
  tasima_basladi: 'Taşıma başladı',
  yolda: 'Yolda',
  teslimat_noktasinda: 'Teslimat noktasına ulaştı',
  teslim_edildi: 'Teslim edildi'
};

async function baglam(ilan_id: string, kullanici_id: string) {
  const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
  if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');

  const kabul = await db.teklif.findFirst({
    where: { ilan_id, durum: 'kabul_edildi' },
    include: {
      tasiyici: { select: { id: true, ad: true, soyad: true, tasiyici_profil: { select: { id: true, plaka: true, arac_turu: true } } } },
      arac: { select: { id: true, plaka: true, arac_turu: true } },
      sirket: { select: { unvan: true, tur: true } }
    }
  });

  const isverenMi = ilan.isveren_id === kullanici_id;
  const erisim = isverenMi ? null : await tasimaErisimi(kabul, kullanici_id);
  if (!isverenMi && !erisim) throw new HttpError(403, 'Bu ilanın takip bilgisini görme yetkiniz yok.');

  return { ilan, kabul, isverenMi, erisim };
}

export class TakipService {

  // İlan sahibi ve kabul edilen taşıyıcı: rota, taşıyıcının son konumu ve kalan mesafe
  static async durum(ilan_id: string, kullanici_id: string) {
    const { ilan, kabul, isverenMi, erisim } = await baglam(ilan_id, kullanici_id);

    const cikis = sehirBul(ilan.cikis_sehri);
    const varis = sehirBul(ilan.varis_sehri);
    const profil = kabul?.tasiyici.tasiyici_profil ?? null;

    const arac = kabul?.arac ?? null;
    let konum: { enlem: number; boylam: number; guncelleme_tarihi: Date; saniye_once: number; guncel: boolean } | null = null;
    if (profil || arac) {
      const sinir = new Date(Date.now() - GECERLI_SAAT * 60 * 60 * 1000);
      // Araç atanmışsa yalnızca o aracın konumu; atanmamış eski işlerde taşıyıcı profili (geriye dönük uyumluluk)
      const son = await db.aracKonum.findFirst({
        where: { ...(arac ? { arac_id: arac.id } : { tasiyici_profil_id: profil!.id }), guncelleme_tarihi: { gte: sinir } },
        orderBy: { guncelleme_tarihi: 'desc' }
      });
      if (son) {
        const saniye = Math.max(0, Math.round((Date.now() - son.guncelleme_tarihi.getTime()) / 1000));
        konum = {
          enlem: son.enlem,
          boylam: son.boylam,
          guncelleme_tarihi: son.guncelleme_tarihi,
          saniye_once: saniye,
          guncel: saniye <= GUNCEL_SANIYE
        };
      }
    }

    let mesafe: { toplam_km: number; kalan_km: number; kalan_saat: number; ilerleme_yuzde: number } | null = null;
    if (cikis && varis) {
      const toplam = cikis === varis ? 0 : yolKm(cikis, varis);
      const kalan = konum ? Math.min(toplam, yolKm(konum, varis)) : toplam;
      mesafe = {
        toplam_km: toplam,
        kalan_km: kalan,
        kalan_saat: Math.round((kalan / ORTALAMA_HIZ) * 10) / 10,
        ilerleme_yuzde: toplam > 0 ? Math.max(0, Math.min(100, Math.round((1 - kalan / toplam) * 100))) : 100
      };
    }

    let sapma: { sapma_km: number; esik_km: number; sapti: boolean } | null = null;
    if (konum && cikis && varis && cikis !== varis && ilan.tasima_durumu !== 'teslim_edildi') {
      const km = Math.round(dogruyaUzaklikKm(konum, cikis, varis));
      sapma = { sapma_km: km, esik_km: SAPMA_ESIK_KM, sapti: km > SAPMA_ESIK_KM };
    }

    const olaylar = await db.tasimaOlayi.findMany({ where: { ilan_id }, orderBy: { tarih: 'asc' } });
    const zaman = (d: TasimaDurumu) => olaylar.find(o => o.durum === d)?.tarih ?? null;
    const adimlar = TASIMA_ASAMALARI.map(d => ({ durum: d, etiket: ASAMA_ETIKET[d], tarih: zaman(d) }));
    const simdiki = TASIMA_ASAMALARI.indexOf(ilan.tasima_durumu);
    const sonraki = simdiki < TASIMA_ASAMALARI.length - 1 ? TASIMA_ASAMALARI[simdiki + 1] : null;

    return {
      rol: isverenMi ? 'isveren' : 'tasiyici',
      yazma: !!erisim?.yazma,
      ilan: { id: ilan.id, baslik: ilan.baslik, durum: ilan.durum },
      tasima: {
        durum: ilan.tasima_durumu,
        etiket: ASAMA_ETIKET[ilan.tasima_durumu],
        adimlar,
        sonraki: sonraki ? { durum: sonraki, etiket: ASAMA_ETIKET[sonraki] } : null
      },
      sapma,
      cikis: cikis ? { ad: cikis.ad, enlem: cikis.enlem, boylam: cikis.boylam } : null,
      varis: varis ? { ad: varis.ad, enlem: varis.enlem, boylam: varis.boylam } : null,
      tasiyici: kabul ? {
        ad: kabul.tasiyici.ad,
        soyad: kabul.tasiyici.soyad,
        sirket_unvan: kabul.sirket?.tur === 'kurumsal' ? kabul.sirket.unvan : null,
        plaka: arac?.plaka ?? profil?.plaka ?? null,
        arac_turu: arac?.arac_turu ?? profil?.arac_turu ?? null
      } : null,
      konum,
      mesafe
    };
  }

  // Yalnızca kabul edilen taşıyıcı, yalnızca iş devam ederken kendi konumunu gönderir
  static async konumGonder(ilan_id: string, kullanici_id: string, enlem: unknown, boylam: unknown) {
    const lat = Number(enlem);
    const lon = Number(boylam);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      throw new HttpError(400, 'Geçersiz konum bilgisi.');
    }

    const { ilan, kabul, erisim } = await baglam(ilan_id, kullanici_id);
    if (!kabul || !erisim?.yazma) throw new HttpError(403, 'Konumu yalnızca işi yürüten taşıyıcı ekibi paylaşabilir.');
    if (ilan.durum !== 'eslesme') throw new HttpError(400, 'Konum yalnızca devam eden işler için paylaşılabilir.');

    const profil = kabul.tasiyici.tasiyici_profil;
    if (!profil) throw new HttpError(404, 'Taşıyıcı profili bulunamadı.');
    if (!kabul.arac_id) throw new HttpError(400, 'Konum paylaşmak için önce bu işe bir araç atanmalıdır.');

    // Tabloyu şişirmemek için kısa aralıklı güncellemeler aynı satırı günceller (araç bazında)
    const sinir = new Date(Date.now() - ARDISIK_GUNCELLEME_DAKIKA * 60 * 1000);
    const son = await db.aracKonum.findFirst({
      where: { arac_id: kabul.arac_id, guncelleme_tarihi: { gte: sinir } },
      orderBy: { guncelleme_tarihi: 'desc' }
    });

    const simdi = new Date();
    if (son) {
      await db.aracKonum.update({ where: { id: son.id }, data: { enlem: lat, boylam: lon, guncelleme_tarihi: simdi } });
    } else {
      await db.aracKonum.create({ data: { tasiyici_profil_id: profil.id, arac_id: kabul.arac_id, enlem: lat, boylam: lon, guncelleme_tarihi: simdi } });
    }

    // Konum izi: taşıma kaydına eklenir (en az 10 sn arayla); eşleştirme için AracKonum "son konum" olarak kalır
    const tasima = await db.tasima.findUnique({ where: { ilan_id }, select: { id: true } });
    if (tasima) {
      const sonIz = await db.konumKaydi.findFirst({ where: { tasima_id: tasima.id }, orderBy: { zaman: 'desc' }, select: { zaman: true } });
      if (konumKaydiGerekliMi(sonIz?.zaman ?? null, simdi)) {
        await db.konumKaydi.create({ data: { tasima_id: tasima.id, arac_id: kabul.arac_id, enlem: lat, boylam: lon, zaman: simdi } });
      }
    }

    await TakipService.konumKontrol(ilan, kabul.tasiyici.ad, lat, lon);
    return { enlem: lat, boylam: lon, guncelleme_tarihi: simdi };
  }

  // Konum geldikten sonra: rota sapması uyarısı ve varışa yaklaşınca otomatik aşama
  private static async konumKontrol(
    ilan: { id: string; isveren_id: string; baslik: string; cikis_sehri: string; varis_sehri: string; tasima_durumu: TasimaDurumu; sapma_bildirim_tarihi: Date | null },
    tasiyiciAd: string, enlem: number, boylam: number
  ) {
    const cikis = sehirBul(ilan.cikis_sehri);
    const varis = sehirBul(ilan.varis_sehri);
    if (!cikis || !varis || cikis === varis) return;
    if (ilan.tasima_durumu === 'teslim_edildi') return;

    const nokta = { enlem, boylam };

    // Varışa yaklaşma → teslimat noktasında (yalnızca yolda iken)
    if (['tasima_basladi', 'yolda'].includes(ilan.tasima_durumu) && yolKm(nokta, varis) <= VARIS_YAKIN_KM) {
      await TakipService.asamaYaz(ilan.id, 'teslimat_noktasinda');
      await BildirimService.olustur({
        kullanici_id: ilan.isveren_id, tip: 'tasima',
        baslik: 'Araç teslimat noktasında',
        mesaj: `"${ilan.baslik}" işinde araç ${varis.ad} teslimat noktasına ulaştı.`,
        link: `/ilanlar/${ilan.id}`
      });
      return;
    }

    // Sapma uyarısı (yalnızca taşıma başladıktan sonra)
    if (!['tasima_basladi', 'yolda'].includes(ilan.tasima_durumu)) return;
    const km = dogruyaUzaklikKm(nokta, cikis, varis);
    if (km <= SAPMA_ESIK_KM) return;
    const sinir = Date.now() - SAPMA_BILDIRIM_ARASI_DK * 60 * 1000;
    if (ilan.sapma_bildirim_tarihi && ilan.sapma_bildirim_tarihi.getTime() > sinir) return;

    await db.ilan.update({ where: { id: ilan.id }, data: { sapma_bildirim_tarihi: new Date() } });
    const mesaj = `"${ilan.baslik}" işinde araç tahmini güzergâhtan yaklaşık ${Math.round(km)} km uzaklaştı.`;
    await BildirimService.olustur({ kullanici_id: ilan.isveren_id, tip: 'sapma', baslik: 'Rota sapması uyarısı', mesaj, link: `/ilanlar/${ilan.id}` });
    const kabul = await db.teklif.findFirst({ where: { ilan_id: ilan.id, durum: 'kabul_edildi' }, select: { tasiyici_id: true } });
    if (kabul) {
      await BildirimService.olustur({ kullanici_id: kabul.tasiyici_id, tip: 'sapma', baslik: 'Rota sapması uyarısı', mesaj: `${tasiyiciAd}, ${mesaj}`, link: `/ilanlar/${ilan.id}` });
    }
  }

  private static async asamaYaz(ilan_id: string, durum: TasimaDurumu) {
    await db.$transaction([
      db.ilan.update({ where: { id: ilan_id }, data: { tasima_durumu: durum } }),
      db.tasimaOlayi.create({ data: { ilan_id, durum } }),
      // Taşıma kaydı aşamayla birlikte güncel tutulur (kayıt yoksa etkisiz)
      db.tasima.updateMany({ where: { ilan_id }, data: { durum, ...(durum === 'teslim_edildi' ? { teslim_tarihi: new Date() } : {}) } })
    ]);
  }

  // Taşıyıcı, taşıma aşamasını yalnızca bir sonraki adıma ilerletebilir
  static async asamaIlerlet(ilan_id: string, kullanici_id: string) {
    const { ilan, kabul, erisim } = await baglam(ilan_id, kullanici_id);
    if (!kabul || !erisim?.yazma) throw new HttpError(403, 'Taşıma aşamasını yalnızca işi yürüten taşıyıcı ekibi güncelleyebilir.');
    if (ilan.durum !== 'eslesme') throw new HttpError(400, 'Aşama yalnızca devam eden işlerde güncellenebilir.');

    const i = TASIMA_ASAMALARI.indexOf(ilan.tasima_durumu);
    if (i >= TASIMA_ASAMALARI.length - 1) throw new HttpError(400, 'Taşıma zaten teslim edildi.');
    const yeni = TASIMA_ASAMALARI[i + 1];

    await TakipService.asamaYaz(ilan_id, yeni);

    const bildirimler: Partial<Record<TasimaDurumu, { baslik: string; mesaj: string }>> = {
      tasima_basladi: { baslik: 'Araç hareket etti', mesaj: `"${ilan.baslik}" işinde taşıma başladı.` },
      teslimat_noktasinda: { baslik: 'Araç teslimat noktasında', mesaj: `"${ilan.baslik}" işinde araç teslimat noktasına ulaştı.` },
      teslim_edildi: { baslik: 'Yük teslim edildi', mesaj: `"${ilan.baslik}" yükü teslim edildi. Teslimatı onaylayıp ödemeyi serbest bırakabilirsiniz.` }
    };
    if (yeni === 'tasima_basladi') {
      // Taşıma başlarken eksik zorunlu belgeler için hatırlatma (hata taşıma akışını durdurmaz)
      try { await BelgeService.eksikBildir(ilan_id); } catch { /* yoksay */ }
    }
    const b = bildirimler[yeni];
    if (b) await BildirimService.olustur({ kullanici_id: ilan.isveren_id, tip: 'tasima', baslik: b.baslik, mesaj: b.mesaj, link: `/ilanlar/${ilan_id}` });

    return { durum: yeni, etiket: ASAMA_ETIKET[yeni] };
  }

  // Taşıma geçmişi: atama değişiklikleri, aşama olayları ve konum izi (ilan sahibi ve taşıma ekibi görür)
  static async gecmis(ilan_id: string, kullanici_id: string) {
    const { ilan } = await baglam(ilan_id, kullanici_id);
    const tasima = await db.tasima.findUnique({ where: { ilan_id } });
    if (!tasima) return { tasima: null, atamalar: [], olaylar: [], iz: [] };

    const [atamalar, olaylar, iz] = await Promise.all([
      db.tasimaAtamasi.findMany({
        where: { tasima_id: tasima.id }, orderBy: { baslangic: 'asc' },
        include: {
          arac: { select: { id: true, plaka: true, arac_turu: true } },
          surucu: { select: { id: true, ad: true, soyad: true } },
          atayan: { select: { id: true, ad: true, soyad: true } }
        }
      }),
      db.tasimaOlayi.findMany({ where: { ilan_id: ilan.id }, orderBy: { tarih: 'asc' } }),
      db.konumKaydi.findMany({ where: { tasima_id: tasima.id }, orderBy: { zaman: 'asc' }, take: 2000, select: { enlem: true, boylam: true, zaman: true, arac_id: true } })
    ]);
    return {
      tasima: { id: tasima.id, durum: tasima.durum, baslangic_tarihi: tasima.baslangic_tarihi, teslim_tarihi: tasima.teslim_tarihi },
      atamalar, olaylar, iz
    };
  }
}
