import path from 'path';
import { randomUUID, createHash } from 'crypto';
import db from '../config/db.js';
import { depo } from '../depo/depo.js';
import { HttpError } from '../utils/httpError.js';
import { kuralBul, TEKLIF_BELGE_TURLERI } from '../config/belgeKurallari.js';
import { izinVarMi } from '../config/izinler.js';
import { SirketService } from './sirketService.js';
import { dosyaTuruBul, MAX_BOYUT } from './belgeService.js';

// İşe özel teklif belgeleri: işveren ilan açarken hangi belgeleri istediğini listeden seçer,
// taşıyıcı (bireysel ya da kurumsal) teklif verirken yalnızca bunları yükler.
// Yükleme önce taslak olur (teklif_id boş); teklif verilince teklife bağlanır. Teklif zaten varsa doğrudan ona bağlanır.

async function tasiyiciBaglami(kullanici_id: string) {
  const u = await SirketService.uyelikBul(kullanici_id);
  if (!u) throw new HttpError(403, 'Taşıyıcı şirket kaydınız bulunamadı.');
  if (!izinVarMi(u.sirket_rolu, 'teklif.ver')) throw new HttpError(403, 'Teklif belgesi yükleme yetkiniz yok.');
  return u;
}

export const istenenTurler = (ilan: { istenen_belgeler: string[] }) => (ilan.istenen_belgeler ?? []) as string[];

export class TeklifBelgeService {

  // Taşıyıcının ilan için yüklemesi gereken belgeler ve mevcut durumu
  static async liste(ilan_id: string, kullanici_id: string) {
    const u = await tasiyiciBaglami(kullanici_id);
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id }, select: { id: true, durum: true, istenen_belgeler: true } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');

    const mevcutTeklif = await db.teklif.findFirst({ where: { ilan_id, sirket_id: u.sirket_id }, select: { id: true, durum: true } });
    const belgeler = await db.belge.findMany({
      where: { kapsam: 'teklif', ilan_id, sirket_id: u.sirket_id, guncel_surum: true, ...(mevcutTeklif ? { teklif_id: mevcutTeklif.id } : { teklif_id: null }) },
      orderBy: { yuklenme_tarihi: 'desc' }
    });
    return {
      teklif_var: !!mevcutTeklif,
      istenen: istenenTurler(ilan).map(tur => {
        const b = belgeler.find(x => x.belge_turu === tur) ?? null;
        return {
          tur, etiket: kuralBul(tur)?.etiket ?? tur,
          belge: b ? { id: b.id, dosya_adi: b.dosya_adi, boyut: b.boyut, yuklenme_tarihi: b.yuklenme_tarihi } : null
        };
      })
    };
  }

  static async yukle(ilan_id: string, kullanici: { id: string }, girdi: { belge_turu?: string; dosya_adi?: string; icerik_base64?: string }) {
    const u = await tasiyiciBaglami(kullanici.id);
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.durum !== 'aktif') throw new HttpError(400, 'Bu ilan artık teklif kabul etmiyor.');

    const tur = String(girdi.belge_turu ?? '');
    if (!(TEKLIF_BELGE_TURLERI as readonly string[]).includes(tur) || !istenenTurler(ilan).includes(tur)) {
      throw new HttpError(400, 'Bu belge bu ilan için istenmiyor.');
    }

    const mevcutTeklif = await db.teklif.findFirst({ where: { ilan_id, sirket_id: u.sirket_id }, select: { id: true, durum: true } });
    if (mevcutTeklif && mevcutTeklif.durum !== 'beklemede') throw new HttpError(400, 'Sonuçlanmış teklifin belgesi değiştirilemez.');

    if (!girdi.icerik_base64 || typeof girdi.icerik_base64 !== 'string') throw new HttpError(400, 'Dosya bulunamadı.');
    const tampon = Buffer.from(girdi.icerik_base64.replace(/^data:[^;]+;base64,/, ''), 'base64');
    if (tampon.length === 0) throw new HttpError(400, 'Dosya boş.');
    if (tampon.length > MAX_BOYUT) throw new HttpError(400, 'Dosya 5 MB sınırını aşıyor.');
    const tip = dosyaTuruBul(tampon);
    if (!tip) throw new HttpError(400, 'Yalnızca PDF, JPG ve PNG dosyaları kabul edilir.');

    const adTemiz = path.basename(String(girdi.dosya_adi || 'belge')).replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 120) || 'belge';
    const depoAdi = `${randomUUID()}.${tip.uzanti}`;
    await (await depo()).yaz(depoAdi, tampon, tip.mime);

    const kapsamKosulu = { kapsam: 'teklif' as const, ilan_id, sirket_id: u.sirket_id, belge_turu: tur as any, teklif_id: mevcutTeklif?.id ?? null };
    const belge = await db.$transaction(async (tx) => {
      const son = await tx.belge.aggregate({ where: kapsamKosulu, _max: { surum_no: true } });
      await tx.belge.updateMany({ where: { ...kapsamKosulu, guncel_surum: true }, data: { guncel_surum: false } });
      return tx.belge.create({
        data: {
          ...kapsamKosulu, surum_no: (son._max.surum_no ?? 0) + 1, guncel_surum: true,
          yukleyen_id: kullanici.id, dosya_adi: adTemiz, dosya_yolu: depoAdi, mime: tip.mime, boyut: tampon.length,
          dosya_hash: createHash('sha256').update(tampon).digest('hex')
        }
      });
    });
    return { id: belge.id, tur, dosya_adi: belge.dosya_adi };
  }

  // Teklif verilirken: istenen her belgenin taslağı var mı? Varsa teklife bağlanır.
  static async eksikleriBul(tx: Pick<typeof db, 'belge'>, ilan: { id: string; istenen_belgeler: string[] }, sirket_id: string) {
    const istenen = istenenTurler(ilan);
    if (istenen.length === 0) return { eksik: [] as string[], taslaklar: [] as { id: string; belge_turu: string }[] };
    const taslaklar = await tx.belge.findMany({
      where: { kapsam: 'teklif', ilan_id: ilan.id, sirket_id, teklif_id: null, guncel_surum: true, belge_turu: { in: istenen as any } },
      select: { id: true, belge_turu: true }
    });
    const eksik = istenen.filter(t => !taslaklar.some(b => b.belge_turu === t)).map(t => kuralBul(t)?.etiket ?? t);
    return { eksik, taslaklar };
  }

  // İşveren, kendi ilanındaki tekliflerin belgelerini görür (indirme ayrıca yetki kontrolünden geçer)
  static async teklifBelgeleri(teklif_idleri: string[]) {
    if (teklif_idleri.length === 0) return new Map<string, any[]>();
    const belgeler = await db.belge.findMany({
      where: { kapsam: 'teklif', teklif_id: { in: teklif_idleri }, guncel_surum: true },
      orderBy: { yuklenme_tarihi: 'asc' },
      select: { id: true, teklif_id: true, belge_turu: true, dosya_adi: true, mime: true, boyut: true, yuklenme_tarihi: true }
    });
    const harita = new Map<string, any[]>();
    for (const b of belgeler) {
      const l = harita.get(b.teklif_id!) ?? [];
      l.push({ id: b.id, belge_turu: b.belge_turu, etiket: kuralBul(b.belge_turu)?.etiket ?? b.belge_turu, dosya_adi: b.dosya_adi, mime: b.mime, boyut: b.boyut, yuklenme_tarihi: b.yuklenme_tarihi });
      harita.set(b.teklif_id!, l);
    }
    return harita;
  }
}
