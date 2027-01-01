import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';


export type ProfilGirdisi = {
  ad?: unknown;
  soyad?: unknown;
  telefon?: unknown;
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
    const sirket = k.rol === 'tasiyici' ? await db.sirket.findUnique({
      where: { id: k.id },
      select: { ad: true, _count: { select: { araclar: true } } }
    }) : null;
    return {
      id: k.id,
      ad: k.ad,
      soyad: k.soyad,
      email: k.email,
      telefon: k.telefon,
      rol: k.rol,
      sirket: sirket ? { ad: sirket.ad, aracSayisi: sirket._count.araclar } : null,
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

    try {
      await db.kullanici.update({where:{id:kullanici_id},data:{ad,soyad,telefon}});
    } catch (err) {
      if ((err as {code?:string}).code==='P2002')
        throw new HttpError(409,'Bu telefon numarası başka bir hesapta kullanılıyor.');
      throw err;
    }
    return this.getir(kullanici_id);
  }
}
