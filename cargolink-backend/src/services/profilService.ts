import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';

const ARAC_TURLERI = ['Tir', 'Kamyonet', 'Kamyon', 'Frigorifik_Tir', 'Tenteli_Tir', 'Tanker', 'Lowbed'] as const;

export type ProfilGirdisi = {
  ad?: unknown;
  soyad?: unknown;
  telefon?: unknown;
  arac_turu?: unknown;
  kapasite_ton?: unknown;
  plaka?: unknown;
  deneyim_yili?: unknown;
};

const metin = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export class ProfilService {

  static async getir(kullanici_id: string) {
    const k = await db.kullanici.findUnique({
      where: { id: kullanici_id },
      include: { tasiyici_profil: true }
    });
    if (!k) throw new HttpError(404, 'Kullanıcı bulunamadı.');

    const p = k.tasiyici_profil;
    return {
      id: k.id,
      ad: k.ad,
      soyad: k.soyad,
      email: k.email,
      telefon: k.telefon,
      rol: k.rol,
      tasiyici_profil: p ? {
        arac_turu: p.arac_turu,
        kapasite_ton: Number(p.kapasite_ton),
        plaka: p.plaka,
        deneyim_yili: p.deneyim_yili,
        ortalama_puan: Number(p.ortalama_puan),
        onaylandi: p.onaylandi
      } : null
    };
  }

  static async guncelle(kullanici_id: string, girdi: ProfilGirdisi) {
    const mevcut = await db.kullanici.findUnique({
      where: { id: kullanici_id },
      include: { tasiyici_profil: true }
    });
    if (!mevcut) throw new HttpError(404, 'Kullanıcı bulunamadı.');

    // --- Kullanıcı alanları ---
    const ad = metin(girdi.ad);
    const soyad = metin(girdi.soyad);
    const telefon = metin(girdi.telefon).replace(/[\s()-]/g, '');

    if (!ad || !soyad) throw new HttpError(400, 'Ad ve soyad boş olamaz.');
    if (ad.length > 50 || soyad.length > 50) throw new HttpError(400, 'Ad ve soyad en fazla 50 karakter olabilir.');
    if (!/^\+?\d{10,13}$/.test(telefon)) throw new HttpError(400, 'Geçerli bir telefon numarası girin (ör. 05XX XXX XXXX).');

    if (telefon !== mevcut.telefon) {
      const baskasi = await db.kullanici.findUnique({ where: { telefon } });
      if (baskasi && baskasi.id !== kullanici_id) throw new HttpError(409, 'Bu telefon numarası başka bir hesapta kullanılıyor.');
    }

    // --- Taşıyıcı araç alanları (yalnızca taşıyıcı profili varsa) ---
    let aracVerisi: { arac_turu: any; kapasite_ton: number; plaka: string; deneyim_yili: number } | null = null;
    if (mevcut.tasiyici_profil) {
      const arac_turu = metin(girdi.arac_turu);
      const kapasite = Number(girdi.kapasite_ton);
      const plaka = metin(girdi.plaka).toUpperCase();
      const deneyim = Number(girdi.deneyim_yili ?? mevcut.tasiyici_profil.deneyim_yili);

      if (!(ARAC_TURLERI as readonly string[]).includes(arac_turu)) throw new HttpError(400, 'Geçersiz araç türü.');
      if (!Number.isFinite(kapasite) || kapasite <= 0 || kapasite > 100) throw new HttpError(400, 'Kapasite 0 ile 100 ton arasında olmalıdır.');
      if (plaka.length < 5 || plaka.length > 15) throw new HttpError(400, 'Geçerli bir plaka girin.');
      if (!Number.isInteger(deneyim) || deneyim < 0 || deneyim > 60) throw new HttpError(400, 'Deneyim yılı 0 ile 60 arasında olmalıdır.');

      if (plaka !== mevcut.tasiyici_profil.plaka) {
        const baskasi = await db.tasiyiciProfil.findUnique({ where: { plaka } });
        if (baskasi && baskasi.kullanici_id !== kullanici_id) throw new HttpError(409, 'Bu plaka başka bir taşıyıcıya kayıtlı.');
      }
      aracVerisi = { arac_turu, kapasite_ton: kapasite, plaka, deneyim_yili: deneyim };
    }

    await db.$transaction(async (tx) => {
      await tx.kullanici.update({ where: { id: kullanici_id }, data: { ad, soyad, telefon } });
      if (aracVerisi) {
        await tx.tasiyiciProfil.update({ where: { kullanici_id }, data: aracVerisi });
      }
    });

    return this.getir(kullanici_id);
  }
}
