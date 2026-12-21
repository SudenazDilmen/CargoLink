import bcrypt from 'bcryptjs';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { hesapKapatmaEngeli } from '../utils/hesapKurallari.js';

export class HesapService {
  // Hesabı pasifleştirir: oturumları düşürür, açık ilanları iptal eder, şirket üyeliklerini pasifler.
  // Kullanıcı, ilan, teklif, ödeme ve belge kayıtları silinmez.
  static async kapat(hedef_id: string) {
    return db.$transaction(async (tx) => {
      const k = await tx.kullanici.findUnique({ where: { id: hedef_id } });
      if (!k) throw new HttpError(404, 'Kullanıcı bulunamadı.');
      if (!k.aktif) throw new HttpError(400, 'Hesap zaten pasif.');

      const aktifTasimaSayisi = await tx.ilan.count({
        where: {
          durum: 'eslesme',
          OR: [
            { isveren_id: hedef_id },
            { teklifler: { some: { durum: 'kabul_edildi', OR: [{ tasiyici_id: hedef_id }, { surucu_id: hedef_id }] } } }
          ]
        }
      });

      const uyelik = await tx.sirketUyesi.findFirst({ where: { kullanici_id: hedef_id, aktif: true, rol: 'sahip' } });
      const digerAktifUyeSayisi = uyelik
        ? await tx.sirketUyesi.count({ where: { sirket_id: uyelik.sirket_id, aktif: true, kullanici_id: { not: hedef_id } } })
        : 0;
      const sonAktifAdminMi = k.rol === 'admin' && (await tx.kullanici.count({ where: { rol: 'admin', aktif: true } })) <= 1;

      const engel = hesapKapatmaEngeli({ rol: k.rol, aktifTasimaSayisi, digerAktifUyeSayisi, sonAktifAdminMi });
      if (engel) throw new HttpError(409, engel);

      await tx.ilan.updateMany({ where: { isveren_id: hedef_id, durum: 'aktif' }, data: { durum: 'iptal' } });
      await tx.sirketUyesi.updateMany({ where: { kullanici_id: hedef_id }, data: { aktif: false } });
      await tx.kullanici.update({ where: { id: hedef_id }, data: { aktif: false, token_surumu: { increment: 1 } } });
    });
  }

  // Yönetici bir hesabı yeniden etkinleştirir (üyelikler otomatik açılmaz; şirket sahibi ekibi yeniden ekler)
  static async etkinlestir(hedef_id: string) {
    const k = await db.kullanici.findUnique({ where: { id: hedef_id } });
    if (!k) throw new HttpError(404, 'Kullanıcı bulunamadı.');
    await db.kullanici.update({ where: { id: hedef_id }, data: { aktif: true } });
  }

  // Kullanıcının kendi hesabını kapatması: şifre doğrulaması şart
  static async kendiHesabiniKapat(kullanici_id: string, sifre: string) {
    const k = await db.kullanici.findUnique({ where: { id: kullanici_id } });
    if (!k) throw new HttpError(404, 'Kullanıcı bulunamadı.');
    if (!(await bcrypt.compare(sifre, k.sifre_hash))) throw new HttpError(403, 'Şifre hatalı.');
    await HesapService.kapat(kullanici_id);
  }
}
