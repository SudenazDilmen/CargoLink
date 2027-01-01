import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { sehirBul } from '../utils/sehirler.js';
import { yukTuruGecerliMi } from '../config/yukTurleri.js';
import { adayDegerlendir, aramaSirala, type IsKaydi } from '../utils/tasiyiciAramaKurali.js';

const KONUM_GECERLILIK_GUN = 7;
const MAX_ADAY = 500;
const MAX_SONUC = 50;

export interface AramaGirdisi { cikis?: unknown; varis?: unknown; tarih?: unknown; tonaj?: unknown; yaricap?: unknown; onayli?: unknown; yuk_turu?: unknown }

// Yük türü süzgeci: taşıyıcının profilinde beyan ettiği yük türleri arasında olmalı (beyan etmeyenler bu süzgeçte çıkmaz)
function yukTuruOku(v: unknown): string | null {
  if (v === undefined || v === null || v === '') return null;
  if (!yukTuruGecerliMi(v)) throw new HttpError(400, 'Geçersiz yük türü.');
  return v;
}

export class TasiyiciAramaService {

  // İşveren: çıkış ili, varış ili ve gidiş tarihine uyan taşıyıcıları bulur; boş dönüş yapanlar öne çıkar.
  static async ara(g: AramaGirdisi) {
    const bos = (v: unknown) => v === undefined || v === null || v === '';
    yukTuruOku(g.yuk_turu);   // hatalı değer her iki yolda da reddedilir
    // Filtre girilmediyse tüm taşıyıcılar listelenir; kısmi filtre (yalnızca bir alan) aşağıda reddedilir
    if (bos(g.cikis) && bos(g.varis) && bos(g.tarih)) return this.tumu(g);
    const cikis = sehirBul(typeof g.cikis === 'string' ? g.cikis : null);
    const varis = sehirBul(typeof g.varis === 'string' ? g.varis : null);
    if (!cikis) throw new HttpError(400, 'Çıkış ili tanınamadı. Listeden bir il seçin.');
    if (!varis) throw new HttpError(400, 'Varış ili tanınamadı. Listeden bir il seçin.');
    if (cikis.ad === varis.ad) throw new HttpError(400, 'Çıkış ve varış ili farklı olmalı.');

    if (typeof g.tarih !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(g.tarih)) throw new HttpError(400, 'Gidiş tarihi YYYY-AA-GG biçiminde olmalı.');
    const tarih = new Date(g.tarih + 'T00:00:00.000Z');
    if (Number.isNaN(tarih.getTime()) || tarih.toISOString().slice(0, 10) !== g.tarih) throw new HttpError(400, 'Geçersiz gidiş tarihi.');
    if (g.tarih < new Date().toISOString().slice(0, 10)) throw new HttpError(400, 'Gidiş tarihi geçmişte olamaz.');

    let tonaj: number | null = null;
    if (g.tonaj !== undefined && g.tonaj !== '' && g.tonaj !== null) {
      tonaj = Number(g.tonaj);
      if (!Number.isFinite(tonaj) || tonaj <= 0 || tonaj > 100) throw new HttpError(400, 'Tonaj 0 ile 100 arasında olmalı.');
    }
    let yaricapKm = 300;
    if (g.yaricap !== undefined && g.yaricap !== '' && g.yaricap !== null) {
      yaricapKm = Number(g.yaricap);
      if (!Number.isFinite(yaricapKm) || yaricapKm < 0 || yaricapKm > 3000) throw new HttpError(400, 'Uzaklık 0 ile 3000 km arasında olmalı.');
    }
    const sadeceOnayli = g.onayli === true || g.onayli === 'true' || g.onayli === '1';
    const yukTuru = yukTuruOku(g.yuk_turu);

    const sirketler = await db.sirket.findMany({
      where: {
        ...(sadeceOnayli ? { onaylandi: true } : {}),
        ...(yukTuru ? { yuk_turleri: { has: yukTuru } } : {}),
        araclar: { some: { aktif: true, ...(tonaj ? { kapasite_ton: { gte: tonaj } } : {}) } },
        uyeler: { some: { rol: 'sahip', aktif: true, kullanici: { aktif: true, rol: 'tasiyici' } } }
      },
      include: {
        araclar: { where: { aktif: true, ...(tonaj ? { kapasite_ton: { gte: tonaj } } : {}) }, select: { id: true, arac_turu: true, kapasite_ton: true } },
        uyeler: {
          where: { rol: 'sahip', aktif: true }, take: 1,
          include: { kullanici: { select: { id: true, ad: true, soyad: true, tasiyici_profil: { select: { id: true } } } } }
        }
      },
      take: MAX_ADAY
    });
    if (sirketler.length === 0) return { filtre: this.filtreOzeti(cikis.ad, varis.ad, g.tarih as string, tonaj, yaricapKm), sonuclar: [], toplam: 0 };

    const sirketIdleri = sirketler.map(s => s.id);
    const aracIdleri = sirketler.flatMap(s => s.araclar.map(a => a.id));
    const profilSirket = new Map<string, string>();
    const aracSirket = new Map<string, string>();
    for (const s of sirketler) {
      const p = s.uyeler[0]?.kullanici.tasiyici_profil?.id;
      if (p) profilSirket.set(p, s.id);
      for (const a of s.araclar) aracSirket.set(a.id, s.id);
    }

    const sinir = new Date(Date.now() - KONUM_GECERLILIK_GUN * 86400000);
    const [teklifler, konumlar] = await Promise.all([
      db.teklif.findMany({
        where: { sirket_id: { in: sirketIdleri }, durum: 'kabul_edildi', ilan: { durum: { in: ['eslesme', 'tamamlandi'] } } },
        select: { sirket_id: true, ilan: { select: { durum: true, cikis_sehri: true, varis_sehri: true, teslim_tarihi: true } } },
        orderBy: { ilan: { teslim_tarihi: 'desc' } }
      }),
      db.aracKonum.findMany({
        where: { guncelleme_tarihi: { gte: sinir }, OR: [{ arac_id: { in: aracIdleri } }, { tasiyici_profil_id: { in: [...profilSirket.keys()] } }] },
        orderBy: { guncelleme_tarihi: 'desc' }, take: 5000,
        select: { enlem: true, boylam: true, arac_id: true, tasiyici_profil_id: true }
      })
    ]);

    const isler = new Map<string, IsKaydi[]>();
    for (const t of teklifler) {
      if (!t.sirket_id) continue;
      const liste = isler.get(t.sirket_id) ?? [];
      liste.push({ durum: t.ilan.durum as 'eslesme' | 'tamamlandi', cikis_sehri: t.ilan.cikis_sehri, varis_sehri: t.ilan.varis_sehri, teslim_tarihi: t.ilan.teslim_tarihi });
      isler.set(t.sirket_id, liste);
    }
    const konumMap = new Map<string, { enlem: number; boylam: number }[]>();
    for (const k of konumlar) {
      const sid = (k.arac_id && aracSirket.get(k.arac_id)) || profilSirket.get(k.tasiyici_profil_id);
      if (!sid) continue;
      const liste = konumMap.get(sid) ?? [];
      liste.push({ enlem: k.enlem, boylam: k.boylam });
      konumMap.set(sid, liste);
    }

    const filtre = { cikis, varis, tarih, yaricapKm };
    const sonuc = [];
    for (const s of sirketler) {
      const sahip = s.uyeler[0]?.kullanici;
      if (!sahip) continue;
      const d = adayDegerlendir({ aracSayisi: s.araclar.length, isler: isler.get(s.id) ?? [], konumlar: konumMap.get(s.id) ?? [], tabanSehir: s.sehir }, filtre);
      if (!d) continue;
      const kurumsal = s.tur === 'kurumsal';
      sonuc.push({
        degerlendirme: d,
        puan: Number(s.ortalama_puan),
        kart: {
          sirket_id: s.id,                                             // iş isteği bu şirkete gönderilir
          yuk_turleri: s.yuk_turleri,
          tasiyici_id: sahip.id,
          ad: kurumsal ? s.unvan : `${sahip.ad} ${sahip.soyad.charAt(0)}.`,   // bireyselde soyad kısaltılır; iletişim bilgisi paylaşılmaz
          tur: s.tur,
          onayli: s.onaylandi,
          ortalama_puan: Number(s.ortalama_puan),
          deneyim_yili: s.deneyim_yili,
          arac: { uygun: s.araclar.length, musait: d.musait_arac, en_buyuk_kapasite: Math.max(...s.araclar.map(a => Number(a.kapasite_ton))), turler: [...new Set(s.araclar.map(a => String(a.arac_turu).replace(/_/g, ' ')))] },
          bos_donus: d.bos_donus, eve_donus: d.eve_donus, konum: d.konum, rota_is_sayisi: d.rota_is_sayisi, sebepler: d.sebepler
        }
      });
    }
    const sirali = aramaSirala(sonuc);
    return { filtre: this.filtreOzeti(cikis.ad, varis.ad, g.tarih as string, tonaj, yaricapKm), sonuclar: sirali.slice(0, MAX_SONUC).map(x => x.kart), toplam: sirali.length };
  }

  // Filtresiz liste: sistemdeki tüm (aktif) taşıyıcılar; puan ve deneyime göre. Konum/müsaitlik hesabı filtre gerektirir.
  private static async tumu(g: AramaGirdisi) {
    const sadeceOnayli = g.onayli === true || g.onayli === 'true' || g.onayli === '1';
    let tonaj: number | null = null;
    if (g.tonaj !== undefined && g.tonaj !== '' && g.tonaj !== null) {
      tonaj = Number(g.tonaj);
      if (!Number.isFinite(tonaj) || tonaj <= 0 || tonaj > 100) throw new HttpError(400, 'Tonaj 0 ile 100 arasında olmalı.');
    }
    const yukTuru = yukTuruOku(g.yuk_turu);
    const sirketler = await db.sirket.findMany({
      where: {
        ...(sadeceOnayli ? { onaylandi: true } : {}),
        ...(yukTuru ? { yuk_turleri: { has: yukTuru } } : {}),
        ...(tonaj ? { araclar: { some: { aktif: true, kapasite_ton: { gte: tonaj } } } } : {}),
        uyeler: { some: { rol: 'sahip', aktif: true, kullanici: { aktif: true, rol: 'tasiyici' } } }
      },
      include: {
        araclar: { where: { aktif: true }, select: { id: true, arac_turu: true, kapasite_ton: true } },
        uyeler: { where: { rol: 'sahip', aktif: true }, take: 1, include: { kullanici: { select: { id: true, ad: true, soyad: true } } } }
      },
      orderBy: [{ ortalama_puan: 'desc' }, { deneyim_yili: 'desc' }, { olusturma_tarihi: 'asc' }],
      take: 200
    });
    const sonuclar = sirketler.filter(s => s.uyeler[0]).map(s => {
      const sahip = s.uyeler[0].kullanici;
      const kurumsal = s.tur === 'kurumsal';
      return {
        sirket_id: s.id, tasiyici_id: sahip.id,
        ad: kurumsal ? s.unvan : `${sahip.ad} ${sahip.soyad.charAt(0)}.`,
        tur: s.tur, onayli: s.onaylandi, ortalama_puan: Number(s.ortalama_puan), deneyim_yili: s.deneyim_yili, yuk_turleri: s.yuk_turleri,
        arac: { uygun: s.araclar.length, musait: null, en_buyuk_kapasite: s.araclar.length ? Math.max(...s.araclar.map(a => Number(a.kapasite_ton))) : 0, turler: [...new Set(s.araclar.map(a => String(a.arac_turu).replace(/_/g, ' ')))] },
        bos_donus: false, eve_donus: false, konum: null, rota_is_sayisi: 0, sebepler: []
      };
    });
    return { filtre: null, sonuclar, toplam: sonuclar.length };
  }

  private static filtreOzeti(cikis: string, varis: string, tarih: string, tonaj: number | null, yaricap_km: number) {
    return { cikis, varis, tarih, tonaj, yaricap_km };
  }
}
