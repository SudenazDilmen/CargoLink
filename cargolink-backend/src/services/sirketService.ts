import type { SirketRolu } from '@prisma/client';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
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
  static async uyelikBul(kullanici_id: string): Promise<Uyelik | null> {
    const u = await db.sirketUyesi.findFirst({
      where: { kullanici_id, aktif: true },
      orderBy: { olusturma_tarihi: 'asc' },
      include: { sirket: { select: { id: true, tur: true, unvan: true, onaylandi: true } } }
    });
    if (!u) return null;
    return { sirket_id: u.sirket.id, sirket_rolu: u.rol, sirket_tur: u.sirket.tur, unvan: u.sirket.unvan, onaylandi: u.sirket.onaylandi };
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
        adres: sirket.adres, telefon: sirket.telefon, yetki_belge_no: sirket.yetki_belge_no, onaylandi: sirket.onaylandi,
        ortalama_puan: Number(sirket.ortalama_puan), deneyim_yili: sirket.deneyim_yili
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
    const yetki = metin(veri.yetki_belge_no, 50); if (yetki !== undefined) data.yetki_belge_no = yetki || null;

    if (veri.vergi_no !== undefined) {
      if (uyelik.sirket_tur !== 'kurumsal') throw new HttpError(400, 'Vergi numarası yalnızca kurumsal hesaplarda tutulur.');
      const vkn = String(veri.vergi_no).trim();
      if (!vergiNoGecerliMi(vkn)) throw new HttpError(400, 'Geçersiz vergi numarası (10 hane ve sağlama basamağı kontrol edilir).');
      const baska = await db.sirket.findFirst({ where: { vergi_no: vkn, id: { not: uyelik.sirket_id } }, select: { id: true } });
      if (baska) throw new HttpError(409, 'Bu vergi numarası başka bir şirkete kayıtlı.');
      data.vergi_no = vkn;
    }

    if (Object.keys(data).length === 0) throw new HttpError(400, 'Güncellenecek alan yok.');
    await db.sirket.update({ where: { id: uyelik.sirket_id }, data });
    return SirketService.benimSirketim(kullanici_id);
  }
}
