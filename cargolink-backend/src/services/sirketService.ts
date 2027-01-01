import type { SirketRolu } from '@prisma/client';
import db from '../config/db.js';
import { yukTuruGecerliMi } from '../config/yukTurleri.js';
import { HttpError } from '../utils/httpError.js';
import { epostaGecerliMi } from '../utils/kurumsalKurali.js';
import { vergiNoGecerliMi } from '../utils/dogrulama.js';

export type HesapTuru = 'isveren' | 'bireysel_tasiyici' | 'kurumsal_tasiyici' | 'admin';

export interface Uyelik {
  sirket_id: string;
  sirket_rolu: SirketRolu;
  sirket_tur: 'bireysel' | 'kurumsal';
  unvan: string;
  onaylandi: boolean;
}

export class SirketService {

  // Kullanıcının aktif şirket üyeliği (yoksa null). İstek başına taze okunur; rol değişikliği anında geçerli olur.
  // Bir kişi birden çok şirkette çalışabilir; o an hangi şirket adına işlem yaptığı "aktif şirket"tir
  // (Kullanici.aktif_sirket_id). Seçilen üyelik artık geçerli değilse (kapatıldı/pasif) ilk aktif üyelik kullanılır.
  static async uyelikBul(kullanici_id: string): Promise<Uyelik | null> {
    const liste = await db.sirketUyesi.findMany({
      where: { kullanici_id, aktif: true },
      orderBy: { olusturma_tarihi: 'asc' },
      include: { sirket: { select: { id: true, tur: true, unvan: true, onaylandi: true } } }
    });
    if (liste.length === 0) return null;
    let u = liste[0];
    if (liste.length > 1) {
      const k = await db.kullanici.findUnique({ where: { id: kullanici_id }, select: { aktif_sirket_id: true } });
      u = liste.find(x => x.sirket_id === k?.aktif_sirket_id) ?? liste[0];
    }
    return { sirket_id: u.sirket.id, sirket_rolu: u.rol, sirket_tur: u.sirket.tur, unvan: u.sirket.unvan, onaylandi: u.sirket.onaylandi };
  }

  // Kullanıcının tüm aktif üyelikleri (şirket değiştirici için)
  static async uyelikleri(kullanici_id: string) {
    const aktif = await SirketService.uyelikBul(kullanici_id);
    const liste = await db.sirketUyesi.findMany({
      where: { kullanici_id, aktif: true }, orderBy: { olusturma_tarihi: 'asc' },
      include: { sirket: { select: { id: true, tur: true, unvan: true, onaylandi: true } } }
    });
    return liste.map(u => ({
      sirket_id: u.sirket_id, unvan: u.sirket.unvan, tur: u.sirket.tur, rol: u.rol, onaylandi: u.sirket.onaylandi,
      aktif_secili: u.sirket_id === aktif?.sirket_id
    }));
  }

  // Aktif şirketi değiştir: yalnızca kendi aktif üyeliklerinden biri seçilebilir
  static async aktifSec(kullanici_id: string, sirket_id: unknown) {
    if (typeof sirket_id !== 'string' || !sirket_id) throw new HttpError(400, 'sirket_id gerekli.');
    const uye = await db.sirketUyesi.findFirst({ where: { kullanici_id, sirket_id, aktif: true } });
    if (!uye) throw new HttpError(403, 'Bu şirkette aktif üyeliğiniz yok.');
    await db.kullanici.update({ where: { id: kullanici_id }, data: { aktif_sirket_id: sirket_id } });
    const u = await SirketService.uyelikBul(kullanici_id);
    return { id: u!.sirket_id, tur: u!.sirket_tur, unvan: u!.unvan, rol: u!.sirket_rolu, onaylandi: u!.onaylandi };
  }

  static hesapTuru(rol: string, uyelik: Uyelik | null): HesapTuru {
    if (rol === 'admin') return 'admin';
    if (rol === 'isveren') return 'isveren';
    return uyelik?.sirket_tur === 'kurumsal' ? 'kurumsal_tasiyici' : 'bireysel_tasiyici';
  }

  static async benimSirketim(kullanici_id: string) {
    const uyelik = await SirketService.uyelikBul(kullanici_id);
    if (!uyelik) throw new HttpError(404, 'Bu hesaba bağlı bir şirket bulunamadı.');

    const sirket = await db.sirket.findUnique({
      where: { id: uyelik.sirket_id },
      include: {
        araclar: { orderBy: { olusturma_tarihi: 'asc' } },
        uyeler: { include: { kullanici: { select: { id: true, ad: true, soyad: true, email: true } } }, orderBy: { olusturma_tarihi: 'asc' } }
      }
    });
    if (!sirket) throw new HttpError(404, 'Şirket bulunamadı.');

    return {
      benim_rolum: uyelik.sirket_rolu,
      sirket: {
        id: sirket.id, tur: sirket.tur, unvan: sirket.unvan, vergi_no: sirket.vergi_no, vergi_dairesi: sirket.vergi_dairesi,
        adres: sirket.adres, telefon: sirket.telefon, eposta: sirket.eposta, sehir: sirket.sehir, yetki_belge_no: sirket.yetki_belge_no, onaylandi: sirket.onaylandi,
        ortalama_puan: Number(sirket.ortalama_puan), deneyim_yili: sirket.deneyim_yili, yuk_turleri: sirket.yuk_turleri, hakkinda: sirket.hakkinda
      },
      araclar: sirket.araclar.map(a => ({
        id: a.id, plaka: a.plaka, arac_turu: a.arac_turu, kapasite_ton: Number(a.kapasite_ton), aktif: a.aktif, onaylandi: a.onaylandi
      })),
      uyeler: sirket.uyeler.map(u => ({
        id: u.id, rol: u.rol, aktif: u.aktif, ad: u.kullanici.ad, soyad: u.kullanici.soyad, email: u.kullanici.email
      }))
    };
  }

  static async guncelle(kullanici_id: string, veri: Record<string, unknown>) {
    const uyelik = await SirketService.uyelikBul(kullanici_id);
    if (!uyelik) throw new HttpError(404, 'Bu hesaba bağlı bir şirket bulunamadı.');

    const metin = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
    const data: Record<string, string | null> = {};

    const unvan = metin(veri.unvan, 200);
    if (unvan !== undefined) {
      if (unvan.length < 2) throw new HttpError(400, 'Unvan en az 2 karakter olmalı.');
      data.unvan = unvan;
    }
    const vd = metin(veri.vergi_dairesi, 100); if (vd !== undefined) data.vergi_dairesi = vd || null;
    const adres = metin(veri.adres, 500); if (adres !== undefined) data.adres = adres || null;
    const tel = metin(veri.telefon, 20); if (tel !== undefined) data.telefon = tel || null;
    const sehir = metin(veri.sehir, 100); if (sehir !== undefined) data.sehir = sehir || null;
    const eposta = metin(veri.eposta, 254);
    if (eposta !== undefined) {
      if (eposta && !epostaGecerliMi(eposta)) throw new HttpError(400, 'Geçerli bir şirket e-postası girin.');
      data.eposta = eposta ? eposta.toLowerCase() : null;
    }
    const hakkinda = metin(veri.hakkinda, 1000); if (hakkinda !== undefined) data.hakkinda = hakkinda || null;
    const yetki = metin(veri.yetki_belge_no, 50); if (yetki !== undefined) data.yetki_belge_no = yetki || null;

    if (veri.vergi_no !== undefined) {
      if (uyelik.sirket_tur !== 'kurumsal') throw new HttpError(400, 'Vergi numarası yalnızca kurumsal hesaplarda tutulur.');
      const vkn = String(veri.vergi_no).trim();
      if (!vergiNoGecerliMi(vkn)) throw new HttpError(400, 'Geçersiz vergi numarası (10 hane ve sağlama basamağı kontrol edilir).');
      const baska = await db.sirket.findFirst({ where: { vergi_no: vkn, id: { not: uyelik.sirket_id } }, select: { id: true } });
      if (baska) throw new HttpError(409, 'Bu vergi numarası başka bir şirkete kayıtlı.');
      data.vergi_no = vkn;
    }

    const ekstra: { yuk_turleri?: string[] } = {};
    if (veri.yuk_turleri !== undefined) {
      if (!Array.isArray(veri.yuk_turleri) || !veri.yuk_turleri.every(yukTuruGecerliMi)) throw new HttpError(400, 'Geçersiz yük türü seçimi.');
      ekstra.yuk_turleri = [...new Set(veri.yuk_turleri as string[])];
    }
    if (Object.keys(data).length === 0 && Object.keys(ekstra).length === 0) throw new HttpError(400, 'Güncellenecek alan yok.');
    await db.sirket.update({ where: { id: uyelik.sirket_id }, data: { ...data, ...ekstra } });
    return SirketService.benimSirketim(kullanici_id);
  }
}
