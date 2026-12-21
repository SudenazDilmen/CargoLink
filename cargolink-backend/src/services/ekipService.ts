import type { SirketRolu } from '@prisma/client';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { SirketService } from './sirketService.js';
import { ROL_ETIKET, kodUret, rolVerebilirMi } from '../utils/ekipKurallari.js';

const DAVET_GUN = 7;

async function yonetenBul(kullanici_id: string) {
  const u = await SirketService.uyelikBul(kullanici_id);
  if (!u) throw new HttpError(404, 'Bu hesaba bağlı bir şirket bulunamadı.');
  if (u.sirket_tur !== 'kurumsal') throw new HttpError(400, 'Ekip yönetimi yalnızca kurumsal hesaplarda vardır.');
  return u;
}

export class EkipService {

  static async davetOlustur(kullanici_id: string, rol: unknown) {
    const u = await yonetenBul(kullanici_id);
    const r = String(rol) as SirketRolu;
    if (!rolVerebilirMi(u.sirket_rolu, r)) throw new HttpError(403, 'Bu rolde davet oluşturma yetkiniz yok.');

    const bekleyen = await db.sirketDavet.count({ where: { sirket_id: u.sirket_id, kullanan_id: null, iptal: false, son_kullanma: { gt: new Date() } } });
    if (bekleyen >= 20) throw new HttpError(400, 'Çok fazla bekleyen davet var. Önce kullanılmayanları iptal edin.');

    const son_kullanma = new Date(Date.now() + DAVET_GUN * 24 * 60 * 60 * 1000);
    for (let deneme = 0; deneme < 5; deneme++) {
      try {
        const d = await db.sirketDavet.create({ data: { sirket_id: u.sirket_id, kod: kodUret(), rol: r, olusturan_id: kullanici_id, son_kullanma } });
        return { id: d.id, kod: d.kod, rol: d.rol, rol_etiket: ROL_ETIKET[d.rol], son_kullanma: d.son_kullanma };
      } catch (e: any) {
        if (e?.code !== 'P2002') throw e; // kod çakışırsa yeniden dene
      }
    }
    throw new HttpError(500, 'Davet kodu üretilemedi, tekrar deneyin.');
  }

  static async davetListe(kullanici_id: string) {
    const u = await yonetenBul(kullanici_id);
    const liste = await db.sirketDavet.findMany({
      where: { sirket_id: u.sirket_id, kullanan_id: null, iptal: false, son_kullanma: { gt: new Date() } },
      orderBy: { olusturma_tarihi: 'desc' }
    });
    return liste.map(d => ({ id: d.id, kod: d.kod, rol: d.rol, rol_etiket: ROL_ETIKET[d.rol], son_kullanma: d.son_kullanma }));
  }

  static async davetIptal(kullanici_id: string, davet_id: string) {
    const u = await yonetenBul(kullanici_id);
    const d = await db.sirketDavet.findUnique({ where: { id: davet_id } });
    if (!d || d.sirket_id !== u.sirket_id) throw new HttpError(404, 'Davet bulunamadı.');
    if (d.kullanan_id) throw new HttpError(400, 'Kullanılmış davet iptal edilemez.');
    await db.sirketDavet.update({ where: { id: davet_id }, data: { iptal: true } });
    return { id: davet_id };
  }

  // Kayıt ekranında kodu girince gösterilir (kod sahibi dışında hiçbir veri sızdırmaz)
  static async davetOnizleme(kod: string) {
    const d = await db.sirketDavet.findUnique({ where: { kod: String(kod).trim().toUpperCase() }, include: { sirket: { select: { unvan: true } } } });
    if (!d || d.iptal || d.kullanan_id || d.son_kullanma <= new Date()) throw new HttpError(404, 'Davet kodu geçersiz veya süresi dolmuş.');
    return { unvan: d.sirket.unvan, rol: d.rol, rol_etiket: ROL_ETIKET[d.rol] };
  }

  // Mevcut hesapla davet koduna katılma (birden fazla şirkette çalışma). Kod tek kullanımlıktır.
  static async katil(kullanici_id: string, kodGirdi: unknown) {
    const kod = String(kodGirdi ?? '').trim().toUpperCase();
    if (!kod) throw new HttpError(400, 'Davet kodu gerekli.');
    const d = await db.sirketDavet.findUnique({ where: { kod }, include: { sirket: { select: { unvan: true, tur: true } } } });
    if (!d || d.iptal || d.kullanan_id || d.son_kullanma <= new Date()) throw new HttpError(404, 'Davet kodu geçersiz veya süresi dolmuş.');
    if (d.sirket.tur !== 'kurumsal') throw new HttpError(400, 'Bu davet kurumsal bir şirkete ait değil.');
    if (d.rol === 'sahip') throw new HttpError(400, 'Geçersiz davet.');

    const var_ = await db.sirketUyesi.findUnique({ where: { sirket_id_kullanici_id: { sirket_id: d.sirket_id, kullanici_id } } });
    if (var_?.aktif) throw new HttpError(400, 'Bu şirkette zaten üyesiniz.');

    await db.$transaction(async (tx) => {
      // Kodu atomik tüket: aynı kodla ikinci kullanım başarısız olur
      const t = await tx.sirketDavet.updateMany({ where: { id: d.id, kullanan_id: null, iptal: false }, data: { kullanan_id: kullanici_id, kullanim_tarihi: new Date() } });
      if (t.count === 0) throw new HttpError(400, 'Davet kodu az önce kullanılmış.');
      if (var_) await tx.sirketUyesi.update({ where: { id: var_.id }, data: { aktif: true, rol: d.rol } });
      else await tx.sirketUyesi.create({ data: { sirket_id: d.sirket_id, kullanici_id, rol: d.rol } });
    });
    return { sirket_id: d.sirket_id, unvan: d.sirket.unvan, rol: d.rol, rol_etiket: ROL_ETIKET[d.rol] };
  }

  // Üye rolü değiştirme / pasife alma
  static async uyeGuncelle(kullanici_id: string, uye_id: string, veri: { rol?: unknown; aktif?: unknown }) {
    const u = await yonetenBul(kullanici_id);
    const hedef = await db.sirketUyesi.findUnique({ where: { id: uye_id } });
    if (!hedef || hedef.sirket_id !== u.sirket_id) throw new HttpError(404, 'Üye bulunamadı.');
    if (hedef.kullanici_id === kullanici_id) throw new HttpError(400, 'Kendi rolünüzü değiştiremezsiniz.');
    if (hedef.rol === 'sahip') throw new HttpError(403, 'Şirket sahibinin rolü değiştirilemez.');
    if (u.sirket_rolu === 'yonetici' && hedef.rol === 'yonetici') throw new HttpError(403, 'Yöneticiyi yalnızca şirket sahibi düzenleyebilir.');

    const data: { rol?: SirketRolu; aktif?: boolean } = {};
    if (veri.rol !== undefined) {
      const r = String(veri.rol) as SirketRolu;
      if (!rolVerebilirMi(u.sirket_rolu, r)) throw new HttpError(403, 'Bu rolü verme yetkiniz yok.');
      data.rol = r;
    }
    if (veri.aktif !== undefined) {
      if (typeof veri.aktif !== 'boolean') throw new HttpError(400, 'Geçersiz değer.');
      data.aktif = veri.aktif;
    }
    if (Object.keys(data).length === 0) throw new HttpError(400, 'Güncellenecek alan yok.');

    // Devam eden işi olan sürücü pasife alınamaz / rolü değiştirilemez
    if (data.aktif === false || (data.rol && data.rol !== 'surucu')) {
      const isVar = await db.teklif.count({ where: { surucu_id: hedef.kullanici_id, durum: 'kabul_edildi', ilan: { durum: 'eslesme' } } });
      if (isVar > 0) throw new HttpError(400, 'Bu sürücünün devam eden işi var. Önce işe başka sürücü atayın.');
    }
    await db.sirketUyesi.update({ where: { id: uye_id }, data });
    return { id: uye_id };
  }
}
