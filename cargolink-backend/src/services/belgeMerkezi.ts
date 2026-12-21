import type { Prisma } from '@prisma/client';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { SirketService } from './sirketService.js';
import { izinVarMi } from '../config/izinler.js';
import { belgeTurleri } from '../config/belgeTurleri.js';
import { listeFiltresi, ListeSorgusu } from '../utils/belgeListeFiltre.js';
import { gecerlilikDurumu } from '../utils/belgeSure.js';
import { surumFarki, gecerliSurum } from '../utils/belgeSurumKurali.js';
import { grupKosulu } from './belgeSurum.js';
import { BildirimService } from './bildirimService.js';

interface Kullanici { id: string; rol: string }

const SAHIPLER = {
  sirket: { select: { id: true, unvan: true, tur: true } },
  arac: { select: { id: true, plaka: true, sirket_id: true } },
  kisi: { select: { id: true, ad: true, soyad: true } },
  yukleyen: { select: { id: true, ad: true, soyad: true } },
  sorumlu: { select: { id: true, ad: true, soyad: true } },
  inceleyen: { select: { id: true, ad: true, soyad: true } },
  ilan: { select: { id: true, baslik: true, isveren_id: true } }
} satisfies Prisma.BelgeInclude;

const ad = (k?: { ad: string; soyad: string } | null) => (k ? `${k.ad} ${k.soyad}` : null);

// Bir kullanıcının görebileceği belgeleri sınırlayan koşul.
//  - Platform yöneticisi: tüm belgeler (inceleme yetkisi yalnızca ona aittir).
//  - Diğer herkes: yalnızca (a) kendi adına olan/yüklediği/sorumlu olduğu belgeler, (b) kendi ilanının ya da kabul edilmiş
//    taşımasının evrakları, (c) 'belge.gor' yetkisi olan şirket rolleri için YALNIZCA kendi şirketinin, araçlarının ve üyelerinin belgeleri.
// Başka bir şirketin belgesi hiçbir koşulda bu listeye girmez.
export async function gorunurlukKosulu(k: Kullanici): Promise<Prisma.BelgeWhereInput | null> {
  if (k.rol === 'admin') return null;
  const veya: Prisma.BelgeWhereInput[] = [
    { kullanici_id: k.id }, { yukleyen_id: k.id }, { sorumlu_id: k.id },
    { kapsam: 'ilan', ilan: { isveren_id: k.id } },
    { kapsam: 'ilan', ilan: { teklifler: { some: { tasiyici_id: k.id, durum: 'kabul_edildi' } } } }
  ];
  const u = await SirketService.uyelikBul(k.id);
  if (u && !izinVarMi(u.sirket_rolu, 'belge.gor') && izinVarMi(u.sirket_rolu, 'arac.belge')) {
    // Filo yöneticisi: yalnızca şirketinin ARAÇ belgeleri (şirket ve kişisel belgeler hariç)
    veya.push({ kapsam: 'arac', arac: { sirket_id: u.sirket_id } });
  }
  if (u && izinVarMi(u.sirket_rolu, 'tasima.gor') && u.sirket_rolu !== 'surucu') {
    // Şirketin kabul edilmiş işlerinin evrakı (sürücü hariç: sürücü yalnızca kendi kişisel belgelerini görür)
    veya.push({ kapsam: 'ilan', ilan: { teklifler: { some: { sirket_id: u.sirket_id, durum: 'kabul_edildi' } } } });
  }
  if (u && izinVarMi(u.sirket_rolu, 'belge.gor')) {
    const uyeler = await db.sirketUyesi.findMany({ where: { sirket_id: u.sirket_id, aktif: true }, select: { kullanici_id: true } });
    veya.push(
      { sirket_id: u.sirket_id },
      { kapsam: 'arac', arac: { sirket_id: u.sirket_id } },
      { kapsam: 'kisi', kullanici_id: { in: uyeler.map(x => x.kullanici_id) } }
    );
  }
  return { OR: veya };
}

function satir(b: any) {
  return {
    id: b.id, kapsam: b.kapsam, belge_turu: b.belge_turu, etiket: belgeTurleri().etiket(b.belge_turu),
    surum_no: b.surum_no, guncel_surum: b.guncel_surum, yerine_gecildi: !!b.yerine_gecen_id,
    dosya_adi: b.dosya_adi, mime: b.mime, boyut: b.boyut,
    durum: b.durum, red_aciklamasi: b.red_aciklamasi,
    gecerlilik_tarihi: b.gecerlilik_tarihi, gecerlilik_durumu: gecerlilikDurumu(b.gecerlilik_tarihi),
    yuklenme_tarihi: b.yuklenme_tarihi, inceleme_tarihi: b.inceleme_tarihi,
    // Dört ayrı rol: sahip (belge kime ait), yükleyen, sorumlu (takip eden), onaylayan (platform incelemesi)
    sahip: b.kapsam === 'ilan' ? (b.ilan?.baslik ?? null) : b.kapsam === 'arac' ? (b.arac?.plaka ?? null)
      : b.kapsam === 'kisi' ? ad(b.kisi) : (b.sirket?.unvan ?? null),
    sahip_id: b.kapsam === 'ilan' ? b.ilan_id : b.kapsam === 'arac' ? b.arac_id : b.kapsam === 'kisi' ? b.kullanici_id : b.sirket_id,
    sirket: b.sirket ?? (b.arac?.sirket_id ? { id: b.arac.sirket_id } : null),
    yukleyen: ad(b.yukleyen), sorumlu: ad(b.sorumlu), sorumlu_id: b.sorumlu_id ?? null, onaylayan: ad(b.inceleyen),
    ilan_id: b.ilan_id
  };
}

export class BelgeMerkezi {

  static async liste(k: Kullanici, sorgu: ListeSorgusu & { sahip?: string }) {
    const turler = belgeTurleri().tumu().map(t => t.tur);
    const { where, q, sayfa, limit, skip } = listeFiltresi(sorgu, turler);
    const gorunur = await gorunurlukKosulu(k);
    const ve: Prisma.BelgeWhereInput[] = [where as Prisma.BelgeWhereInput];
    if (gorunur) ve.push(gorunur);

    // Şirket filtresi: şirket belgeleri + o şirketin araçları + üyelerinin kişisel belgeleri (yetki koşuluyla zaten daraltılmıştır)
    if (sorgu.sirket_id) {
      const uyeler = await db.sirketUyesi.findMany({ where: { sirket_id: sorgu.sirket_id }, select: { kullanici_id: true } });
      ve.push({ OR: [{ sirket_id: sorgu.sirket_id }, { arac: { sirket_id: sorgu.sirket_id } }, { kapsam: 'kisi', kullanici_id: { in: uyeler.map(u => u.kullanici_id) } }] });
      delete (where as any).sirket_id;
    }
    // Sahip filtresi: belirli bir kullanıcı / araç / ilan / şirket kimliği
    if (sorgu.sahip) ve.push({ OR: [{ kullanici_id: sorgu.sahip }, { arac_id: sorgu.sahip }, { ilan_id: sorgu.sahip }, { sirket_id: sorgu.sahip }] });
    if (q) ve.push({ OR: [
      { dosya_adi: { contains: q, mode: 'insensitive' } },
      { arac: { plaka: { contains: q, mode: 'insensitive' } } },
      { sirket: { unvan: { contains: q, mode: 'insensitive' } } },
      { kisi: { OR: [{ ad: { contains: q, mode: 'insensitive' } }, { soyad: { contains: q, mode: 'insensitive' } }] } },
      { ilan: { baslik: { contains: q, mode: 'insensitive' } } }
    ] });

    const [toplam, belgeler] = await Promise.all([
      db.belge.count({ where: { AND: ve } }),
      db.belge.findMany({ where: { AND: ve }, orderBy: { yuklenme_tarihi: 'desc' }, skip, take: limit, include: SAHIPLER })
    ]);
    return { toplam, sayfa, limit, belgeler: belgeler.map(satir) };
  }

  // Tek bir belgeye erişim: görünürlük koşuluyla aynı kural; yoksa 404 (varlığı sızdırılmaz)
  static async belgeBul(k: Kullanici, id: string) {
    const gorunur = await gorunurlukKosulu(k);
    const b = await db.belge.findFirst({ where: gorunur ? { AND: [{ id }, gorunur] } : { id }, include: SAHIPLER });
    if (!b) throw new HttpError(404, 'Belge bulunamadı.');
    return b;
  }

  // Aynı sahip + tür için tüm sürümler (en yeniden eskiye)
  static async gecmis(k: Kullanici, id: string) {
    const b = await BelgeMerkezi.belgeBul(k, id);
    const gorunur = await gorunurlukKosulu(k);
    const grup = grupKosulu(b, b.belge_turu);
    const surumler = await db.belge.findMany({
      where: gorunur ? { AND: [grup, gorunur] } : grup, orderBy: { surum_no: 'desc' }, include: SAHIPLER
    });
    const gecerli = gecerliSurum(surumler as any);
    return {
      belge_turu: b.belge_turu, etiket: belgeTurleri().etiket(b.belge_turu), kapsam: b.kapsam,
      gecerli_surum_id: gecerli?.id ?? null,
      surumler: surumler.map(s => ({ ...satir(s), gecerli: s.id === gecerli?.id }))
    };
  }

  static async karsilastir(k: Kullanici, a_id: string, b_id: string) {
    const [a, b] = await Promise.all([BelgeMerkezi.belgeBul(k, a_id), BelgeMerkezi.belgeBul(k, b_id)]);
    const ayniGrup = a.kapsam === b.kapsam && a.belge_turu === b.belge_turu
      && (a.ilan_id ?? a.arac_id ?? a.kullanici_id ?? a.sirket_id) === (b.ilan_id ?? b.arac_id ?? b.kullanici_id ?? b.sirket_id);
    if (!ayniGrup) throw new HttpError(400, 'Yalnızca aynı belgenin sürümleri karşılaştırılabilir.');
    const [eski, yeni] = a.surum_no <= b.surum_no ? [a, b] : [b, a];
    return { eski: satir(eski), yeni: satir(yeni), farklar: surumFarki(eski as any, yeni as any) };
  }

  // Sorumlu kişi atama: platform yöneticisi herhangi bir belge için; şirket tarafında yalnızca üye yönetimi yetkisi olanlar
  // (sahip/yönetici) ve yalnızca kendi şirketinin belgeleri için. Sorumlu, aynı şirketin aktif üyesi olmalıdır.
  static async sorumluAta(k: Kullanici, id: string, sorumlu_id: string | null) {
    const b = await BelgeMerkezi.belgeBul(k, id);
    const belgeSirketId = b.sirket_id ?? b.arac?.sirket_id ?? null;

    if (k.rol !== 'admin') {
      const u = await SirketService.uyelikBul(k.id);
      if (!u || !izinVarMi(u.sirket_rolu, 'uye.yonet')) throw new HttpError(403, 'Sorumlu atamak için şirket yöneticisi olmalısınız.');
      if (!belgeSirketId || belgeSirketId !== u.sirket_id) throw new HttpError(403, 'Yalnızca kendi şirketinizin belgeleri için sorumlu atayabilirsiniz.');
    }
    if (b.kapsam === 'ilan') throw new HttpError(400, 'İlan evrakları için sorumlu atanmaz.');
    if (sorumlu_id) {
      if (!belgeSirketId) throw new HttpError(400, 'Bu belge bir şirkete bağlı değil.');
      const uye = await db.sirketUyesi.findFirst({ where: { sirket_id: belgeSirketId, kullanici_id: sorumlu_id, aktif: true } });
      if (!uye) throw new HttpError(400, 'Sorumlu, belgenin şirketinin aktif bir üyesi olmalıdır.');
    }
    // Sorumluluk belgenin tüm sürümleri için geçerlidir (aynı sahip + tür)
    await db.belge.updateMany({ where: grupKosulu(b, b.belge_turu), data: { sorumlu_id } });
    if (sorumlu_id && sorumlu_id !== k.id) {
      await BildirimService.olustur({
        kullanici_id: sorumlu_id, tip: 'belge_sorumlu', baslik: 'Belge sorumluluğu',
        mesaj: `${belgeTurleri().etiket(b.belge_turu)} belgesinin takibi size atandı.`, link: '/belgelerim',
        anahtar: `belge_sorumlu:${b.id}:${sorumlu_id}`
      });
    }
    return { belge_turu: b.belge_turu, sorumlu_id };
  }
}
