import { randomUUID } from 'crypto';
import db from '../config/db.js';
import { depo } from '../depo/depo.js';
import { HttpError } from '../utils/httpError.js';
import { SirketService } from './sirketService.js';
import { izinVarMi } from '../config/izinler.js';
import { dosyaTuruBul, MAX_BOYUT } from './belgeService.js';

export const MAX_FOTO = 5;   // araç başına

async function yetkiliArac(kullanici_id: string, arac_id: string) {
  const u = await SirketService.uyelikBul(kullanici_id);
  if (!u) throw new HttpError(404, 'Bu hesaba bağlı bir şirket bulunamadı.');
  if (!izinVarMi(u.sirket_rolu, 'arac.yonet')) throw new HttpError(403, 'Araç fotoğrafı yönetme yetkiniz yok.');
  const arac = await db.arac.findUnique({ where: { id: arac_id }, select: { id: true, sirket_id: true } });
  if (!arac || arac.sirket_id !== u.sirket_id) throw new HttpError(404, 'Araç bulunamadı.');
  return arac;
}

export class AracFotoService {

  // Yalnızca JPG/PNG (PDF fotoğraf değildir); tür dosyanın ilk baytlarından anlaşılır
  static async yukle(kullanici_id: string, arac_id: string, girdi: { icerik_base64?: unknown }) {
    const arac = await yetkiliArac(kullanici_id, arac_id);
    if (typeof girdi.icerik_base64 !== 'string' || !girdi.icerik_base64) throw new HttpError(400, 'Fotoğraf bulunamadı.');
    const tampon = Buffer.from(girdi.icerik_base64.replace(/^data:[^;]+;base64,/, ''), 'base64');
    if (tampon.length === 0) throw new HttpError(400, 'Fotoğraf boş.');
    if (tampon.length > MAX_BOYUT) throw new HttpError(400, 'Fotoğraf 5 MB sınırını aşıyor.');
    const tip = dosyaTuruBul(tampon);
    if (!tip || tip.mime === 'application/pdf') throw new HttpError(400, 'Yalnızca JPG ve PNG fotoğraf kabul edilir.');

    const adet = await db.aracFoto.count({ where: { arac_id: arac.id } });
    if (adet >= MAX_FOTO) throw new HttpError(400, `Bir araç için en fazla ${MAX_FOTO} fotoğraf yüklenebilir.`);

    const anahtar = `arac-${randomUUID()}.${tip.uzanti}`;
    await (await depo()).yaz(anahtar, tampon, tip.mime);
    const f = await db.aracFoto.create({ data: { arac_id: arac.id, dosya_yolu: anahtar, mime: tip.mime, boyut: tampon.length, yukleyen_id: kullanici_id } });
    return { id: f.id };
  }

  static async sil(kullanici_id: string, arac_id: string, foto_id: string) {
    const arac = await yetkiliArac(kullanici_id, arac_id);
    const f = await db.aracFoto.findUnique({ where: { id: foto_id } });
    if (!f || f.arac_id !== arac.id) throw new HttpError(404, 'Fotoğraf bulunamadı.');
    await db.aracFoto.delete({ where: { id: f.id } });   // dosya depoda kalır (geri dönüşsüz silme için ayrı temizlik işi gerekir)
    return { id: f.id };
  }

  // Dosya bağlantısı: işveren ve admin (taşıyıcıyı incelemek için) ile aracın kendi şirketi
  static async dosyaGetir(foto_id: string, kullanici: { id: string; rol: string }) {
    const f = await db.aracFoto.findUnique({ where: { id: foto_id }, include: { arac: { select: { sirket_id: true, aktif: true } } } });
    if (!f) throw new HttpError(404, 'Fotoğraf bulunamadı.');
    if (kullanici.rol === 'tasiyici') {
      const u = await SirketService.uyelikBul(kullanici.id);
      if (!u || u.sirket_id !== f.arac.sirket_id) throw new HttpError(404, 'Fotoğraf bulunamadı.');
    } else if (kullanici.rol !== 'isveren' && kullanici.rol !== 'admin') {
      throw new HttpError(403, 'Yetkiniz yok.');
    }
    return { anahtar: f.dosya_yolu, mime: f.mime, ad: `arac-foto.${f.mime === 'image/png' ? 'png' : 'jpg'}` };
  }
}
