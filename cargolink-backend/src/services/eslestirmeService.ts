import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { sehirBul, enYakinSehir, rotaBilgisi } from '../utils/sehirler.js';
import {
  skorla, ilanUyumYuzdesi, aracAdi, AGIRLIK,
  type Referans, type IlanGirdi, type ProfilGirdi
} from './eslestirmeScoring.js';

const KONUM_GECERLILIK_GUN = 7;

const profilGirdisi = (p: { arac_turu: string; kapasite_ton: unknown; ortalama_puan: unknown; deneyim_yili: number }): ProfilGirdi => ({
  arac_turu: p.arac_turu,
  kapasite_ton: Number(p.kapasite_ton),
  ortalama_puan: Number(p.ortalama_puan),
  deneyim_yili: p.deneyim_yili
});

const ilanGirdisi = (i: { yuk_turu: string; tonaj: unknown; esya_ozelligi: string | null; aciklama: string; cikis_sehri: string }): IlanGirdi => ({
  yuk_turu: i.yuk_turu,
  tonaj: Number(i.tonaj),
  esya_ozelligi: i.esya_ozelligi,
  aciklama: i.aciklama,
  cikis_sehri: i.cikis_sehri
});

export class EslestirmeService {

  // Her taşıyıcının "şu an nerede / nerede olacak" referans noktası.
  // Öncelik: devam eden işin varış şehri (boş dönüş) > taze konum bildirimi > son tamamlanan işin varışı
  private static async referansKonumlari(
    liste: { kullanici_id: string; profil_id: string }[]
  ): Promise<Map<string, Referans>> {
    const sonuc = new Map<string, Referans>();
    if (liste.length === 0) return sonuc;

    const kullaniciIdleri = liste.map((l) => l.kullanici_id);
    const profilIdleri = liste.map((l) => l.profil_id);
    const sinir = new Date(Date.now() - KONUM_GECERLILIK_GUN * 24 * 60 * 60 * 1000);

    const [kabulEdilenler, konumlar] = await Promise.all([
      db.teklif.findMany({
        where: {
          tasiyici_id: { in: kullaniciIdleri },
          durum: 'kabul_edildi',
          ilan: { durum: { in: ['eslesme', 'tamamlandi'] } }
        },
        include: { ilan: { select: { durum: true, varis_sehri: true } } },
        orderBy: { ilan: { teslim_tarihi: 'desc' } }
      }),
      db.aracKonum.findMany({
        where: { tasiyici_profil_id: { in: profilIdleri }, guncelleme_tarihi: { gte: sinir } },
        orderBy: { guncelleme_tarihi: 'desc' }
      })
    ]);

    for (const { kullanici_id, profil_id } of liste) {
      const mevcutIs = kabulEdilenler.find((t) => t.tasiyici_id === kullanici_id && t.ilan.durum === 'eslesme');
      const sonIs = kabulEdilenler.find((t) => t.tasiyici_id === kullanici_id && t.ilan.durum === 'tamamlandi');
      const konum = konumlar.find((k) => k.tasiyici_profil_id === profil_id);

      const mevcutVaris = sehirBul(mevcutIs?.ilan.varis_sehri);
      const sonVaris = sehirBul(sonIs?.ilan.varis_sehri);

      if (mevcutVaris) {
        sonuc.set(kullanici_id, { enlem: mevcutVaris.enlem, boylam: mevcutVaris.boylam, sehir: mevcutVaris.ad, kaynak: 'devam_eden_is' });
      } else if (konum) {
        const yakin = enYakinSehir(konum);
        sonuc.set(kullanici_id, { enlem: konum.enlem, boylam: konum.boylam, sehir: yakin.ad, kaynak: 'arac_konumu' });
      } else if (sonVaris) {
        sonuc.set(kullanici_id, { enlem: sonVaris.enlem, boylam: sonVaris.boylam, sehir: sonVaris.ad, kaynak: 'son_is' });
      }
    }
    return sonuc;
  }

  // 1) İşveren: ilanına en uygun taşıyıcılar
  static async ilanIcinTasiyicilar(ilan_id: string, isveren_id: string) {
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu ilan için öneri görme yetkiniz yok.');
    if (ilan.durum !== 'aktif') throw new HttpError(400, 'Öneriler yalnızca aktif ilanlar için yapılır.');

    const profiller = await db.tasiyiciProfil.findMany({
      where: { kullanici: { aktif: true } },
      include: { kullanici: { select: { id: true, ad: true, soyad: true } } }
    });

    const idler = profiller.map((p) => p.kullanici_id);
    const [referanslar, teklifler, davetler] = await Promise.all([
      this.referansKonumlari(profiller.map((p) => ({ kullanici_id: p.kullanici_id, profil_id: p.id }))),
      db.teklif.findMany({
        where: { ilan_id, tasiyici_id: { in: idler } },
        select: { id: true, tasiyici_id: true, teklif_fiyat: true, durum: true }
      }),
      db.bildirim.findMany({
        where: { tip: 'ilan_daveti', link: `/ilanlar/${ilan_id}`, kullanici_id: { in: idler } },
        select: { kullanici_id: true }
      })
    ]);

    const girdi = ilanGirdisi(ilan);
    const sonuc = [];
    for (const p of profiller) {
      const skor = skorla(girdi, profilGirdisi(p), referanslar.get(p.kullanici_id) ?? null);
      if (!skor) continue; // kapasitesi yetmeyen taşıyıcı elenir

      const teklif = teklifler.find((t) => t.tasiyici_id === p.kullanici_id);
      sonuc.push({
        tasiyici: { id: p.kullanici.id, ad: p.kullanici.ad, soyad: p.kullanici.soyad },
        profil: {
          arac_turu: p.arac_turu,
          arac_adi: aracAdi(p.arac_turu),
          kapasite_ton: Number(p.kapasite_ton),
          ortalama_puan: Number(p.ortalama_puan),
          deneyim_yili: p.deneyim_yili
        },
        skor: skor.toplam,
        agirlik: AGIRLIK,
        puan_detay: {
          kapasite: skor.kapasite, arac: skor.arac, puan: skor.puan,
          deneyim: skor.deneyim, konum: skor.konum
        },
        sebepler: Object.values(skor.sebepler).filter((s): s is string => !!s),
        konum_km: skor.konum_km,
        bos_donus: skor.bos_donus,
        teklif: teklif ? { id: teklif.id, fiyat: Number(teklif.teklif_fiyat), durum: teklif.durum } : null,
        davet_edildi: davetler.some((d) => d.kullanici_id === p.kullanici_id)
      });
    }

    sonuc.sort((a, b) => b.skor - a.skor);
    return sonuc.slice(0, 10);
  }

  // 2) İşveren: seçtiği taşıyıcıyı ilana davet eder (bildirim gider)
  static async davetEt(ilan_id: string, tasiyici_id: string, isveren_id: string) {
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu ilan için davet gönderme yetkiniz yok.');
    if (ilan.durum !== 'aktif') throw new HttpError(400, 'Sadece aktif ilanlar için davet gönderilebilir.');

    const tasiyici = await db.kullanici.findUnique({ where: { id: tasiyici_id } });
    if (!tasiyici || tasiyici.rol !== 'tasiyici' || !tasiyici.aktif) {
      throw new HttpError(404, 'Taşıyıcı bulunamadı.');
    }

    const link = `/ilanlar/${ilan_id}`;
    const mevcut = await db.bildirim.findFirst({
      where: { kullanici_id: tasiyici_id, tip: 'ilan_daveti', link }
    });
    if (mevcut) throw new HttpError(409, 'Bu taşıyıcıya zaten davet gönderildi.');

    return BildirimService.olustur({
      kullanici_id: tasiyici_id,
      tip: 'ilan_daveti',
      baslik: 'Size uygun bir ilan var',
      mesaj: `"${ilan.baslik}" (${ilan.cikis_sehri} → ${ilan.varis_sehri}, ${Number(ilan.tonaj)} ton) ilanı için davet edildiniz. Teklif vermeyi düşünebilirsiniz.`,
      link
    });
  }

  // 3) Taşıyıcı: kendine uygun aktif ilanlar (boş dönüş dahil)
  static async banaUygunIlanlar(kullanici_id: string) {
    const profil = await db.tasiyiciProfil.findUnique({ where: { kullanici_id } });
    if (!profil) throw new HttpError(404, 'Taşıyıcı profiliniz bulunamadı.');

    const referans = (await this.referansKonumlari([{ kullanici_id, profil_id: profil.id }])).get(kullanici_id) ?? null;

    const ilanlar = await db.ilan.findMany({
      where: {
        durum: 'aktif',
        tonaj: { lte: profil.kapasite_ton },
        NOT: { teklifler: { some: { tasiyici_id: kullanici_id } } }
      },
      include: { isveren: { select: { ad: true, soyad: true } } },
      orderBy: { olusturma_tarihi: 'desc' },
      take: 100
    });

    const pGirdi = profilGirdisi(profil);
    const sonuc = [];
    for (const ilan of ilanlar) {
      const skor = skorla(ilanGirdisi(ilan), pGirdi, referans);
      if (!skor) continue;
      const rota = rotaBilgisi(ilan.cikis_sehri, ilan.varis_sehri);
      sonuc.push({
        ilan: {
          id: ilan.id,
          baslik: ilan.baslik,
          cikis_sehri: ilan.cikis_sehri,
          varis_sehri: ilan.varis_sehri,
          yuk_turu: ilan.yuk_turu,
          tonaj: Number(ilan.tonaj),
          beklenen_fiyat: ilan.beklenen_fiyat ? Number(ilan.beklenen_fiyat) : null,
          acil_mi: ilan.acil_mi,
          yukleme_tarihi: ilan.yukleme_tarihi,
          isveren: `${ilan.isveren.ad} ${ilan.isveren.soyad}`
        },
        uyum: ilanUyumYuzdesi(skor),
        bos_donus: skor.bos_donus,
        konum_km: skor.konum_km,
        mesafe_km: rota?.mesafe_km ?? null,
        sebepler: [skor.sebepler.kapasite, skor.sebepler.arac, skor.sebepler.konum]
      });
    }

    // Önce boş dönüş fırsatları, sonra uyum yüzdesi
    sonuc.sort((a, b) => Number(b.bos_donus) - Number(a.bos_donus) || b.uyum - a.uyum);
    return sonuc.slice(0, 20);
  }

  // 4) Taşıyıcı bulunduğu şehri bildirir
  static async konumGuncelle(kullanici_id: string, sehirAdi: string) {
    const sehir = sehirBul(sehirAdi);
    if (!sehir) throw new HttpError(400, 'Şehir tanınamadı. Lütfen listedeki bir şehri seçin.');

    const profil = await db.tasiyiciProfil.findUnique({ where: { kullanici_id } });
    if (!profil) throw new HttpError(404, 'Taşıyıcı profiliniz bulunamadı.');

    await db.aracKonum.create({
      data: { tasiyici_profil_id: profil.id, enlem: sehir.enlem, boylam: sehir.boylam }
    });
    return { sehir: sehir.ad, enlem: sehir.enlem, boylam: sehir.boylam };
  }

  // 5) Taşıyıcının sistemde şu an geçerli referans konumu
  static async benimKonumum(kullanici_id: string) {
    const profil = await db.tasiyiciProfil.findUnique({ where: { kullanici_id } });
    if (!profil) throw new HttpError(404, 'Taşıyıcı profiliniz bulunamadı.');

    const referans = (await this.referansKonumlari([{ kullanici_id, profil_id: profil.id }])).get(kullanici_id);
    return referans ? { sehir: referans.sehir, kaynak: referans.kaynak } : null;
  }
}
