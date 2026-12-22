import type { Prisma } from '@prisma/client';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { teklifTarafindaMi, teklifTarafiKullanicilari } from './teklifTarafi.js';
import { tasimaDurumuOku } from './tasimaKayit.js';
import { iadeTutariBelirle, iptalYolu, nedenDogrula, odemeSonucu } from '../utils/iptalKurali.js';

// SİMÜLASYON: iade gerçek para hareketi yapmaz; yalnızca emanet kaydının akıbetini işler.
// Taşıyıcı tarafındaki işlemler 'odeme.gor' yetkisi ister (şirket sahibi/yöneticisi; bireyselde taşıyıcının kendisi): iptal para sonucu doğurur.
const TASIYICI_IZNI = 'odeme.gor' as const;

async function baglam(ilan_id: string, kullanici_id: string) {
  const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
  if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
  const kabul = await db.teklif.findFirst({ where: { ilan_id, durum: 'kabul_edildi' } });
  const isverenMi = ilan.isveren_id === kullanici_id;
  const tasiyiciMi = !!kabul && await teklifTarafindaMi(kullanici_id, kabul, TASIYICI_IZNI);
  if (!isverenMi && !tasiyiciMi) throw new HttpError(403, 'Bu işin iptal işlemlerini yapma yetkiniz yok.');
  return { ilan, kabul, taraf: (isverenMi ? 'isveren' : 'tasiyici') as 'isveren' | 'tasiyici' };
}

const talepSade = (t: { id: string; taraf: string; neden: string; asama: string; iade_tutari: unknown; durum: string; yanit_notu: string | null; yanit_tarihi: Date | null; olusturma_tarihi: Date; talep_eden_id: string }, benimId: string) => ({
  id: t.id, taraf: t.taraf, neden: t.neden, asama: t.asama, iade_tutari: t.iade_tutari === null ? null : Number(t.iade_tutari),
  durum: t.durum, yanit_notu: t.yanit_notu, yanit_tarihi: t.yanit_tarihi, olusturma_tarihi: t.olusturma_tarihi, benim: t.talep_eden_id === benimId
});

// İptali uygular: ilan iptal, taşıma kapanır, atamalar biter, emanet sonuçlanır, taraflara bildirim gider.
async function uygula(tx: Prisma.TransactionClient, ilan: { id: string; baslik: string; isveren_id: string }, kabul: { tasiyici_id: string; sirket_id: string | null }, iade: number | null, nedenMetni: string) {
  const simdi = new Date();
  const g = await tx.ilan.updateMany({ where: { id: ilan.id, durum: 'eslesme' }, data: { durum: 'iptal' } });
  if (g.count !== 1) throw new HttpError(409, 'Bu iş zaten iptal edilmiş ya da tamamlanmış.');
  await tx.tasima.updateMany({ where: { ilan_id: ilan.id }, data: { iptal_tarihi: simdi } });
  await tx.tasimaAtamasi.updateMany({ where: { tasima: { ilan_id: ilan.id }, bitis: null }, data: { bitis: simdi, neden: 'İş iptal edildi' } });

  let odemeMesaji = '';
  const odeme = await tx.odeme.findUnique({ where: { ilan_id: ilan.id } });
  if (odeme && odeme.durum === 'emanette') {
    const s = odemeSonucu(Number(odeme.tutar), iade);
    const t = await tx.odeme.updateMany({
      where: { id: odeme.id, durum: 'emanette' },
      data: { durum: s.durum, iade_tutari: s.iade_tutari, iade_tarihi: simdi, ...(s.tasiyiciya > 0 ? { serbest_tarihi: simdi } : {}) }
    });
    if (t.count !== 1) throw new HttpError(409, 'Ödeme durumu değişmiş, işlem tekrarlanmalı.');
    const tl = (n: number) => `${n.toLocaleString('tr-TR')} ₺`;
    odemeMesaji = s.durum === 'iade_edildi' ? ` Emanetteki ${tl(s.iade_tutari)} işverene iade edildi.`
      : s.durum === 'kismi_iade' ? ` Emanetten ${tl(s.iade_tutari)} işverene iade edildi, ${tl(s.tasiyiciya)} taşıyıcıya aktarıldı.`
      : ` Emanetteki ${tl(s.tasiyiciya)} taşıyıcıya aktarıldı.`;
  }

  const mesaj = `"${ilan.baslik}" işi iptal edildi. Neden: ${nedenMetni}.${odemeMesaji}`;
  const alicilar = new Set<string>([ilan.isveren_id, ...(await teklifTarafiKullanicilari(kabul, 'teklif.ver'))]);
  for (const kullanici_id of alicilar) {
    await BildirimService.olustur({ kullanici_id, tip: 'iptal', baslik: 'İş iptal edildi', mesaj, link: `/ilanlar/${ilan.id}` }, tx);
  }
}

export class IptalService {

  static async durum(ilan_id: string, kullanici_id: string) {
    const { ilan, kabul, taraf } = await baglam(ilan_id, kullanici_id);
    const asama = await tasimaDurumuOku(ilan);
    const odeme = await db.odeme.findUnique({ where: { ilan_id } });
    const talepler = await db.iptalTalebi.findMany({ where: { ilan_id }, orderBy: { olusturma_tarihi: 'desc' }, take: 20 });
    const bekleyen = talepler.find(t => t.durum === 'beklemede') ?? null;
    const yol = ilan.durum === 'eslesme' ? iptalYolu(asama) : 'yok';
    return {
      taraf, ilan_durum: ilan.durum, asama, yol,
      iptal_edilebilir: yol !== 'yok' && !bekleyen,
      emanette_tutar: odeme?.durum === 'emanette' ? Number(odeme.tutar) : null,
      bekleyen: bekleyen ? { ...talepSade(bekleyen, kullanici_id), yanitlayabilir: bekleyen.taraf !== taraf } : null,
      gecmis: talepler.filter(t => t.durum !== 'beklemede').map(t => talepSade(t, kullanici_id)),
      tutar_gosterilir: !!kabul
    };
  }

  // Taşıma başlamadıysa doğrudan iptal; başladıysa karşı tarafa onay talebi
  static async iptalEt(ilan_id: string, kullanici_id: string, girdi: { neden?: unknown; iade_tutari?: unknown }) {
    const { ilan, kabul, taraf } = await baglam(ilan_id, kullanici_id);
    if (ilan.durum !== 'eslesme') throw new HttpError(400, 'Yalnızca devam eden (eşleşmiş) işler iptal edilebilir.');
    if (!kabul) throw new HttpError(400, 'Kabul edilmiş bir teklif bulunamadı.');
    const neden = nedenDogrula(girdi.neden);
    const asama = await tasimaDurumuOku(ilan);
    const yol = iptalYolu(asama);
    if (yol === 'yok') throw new HttpError(400, 'Teslim edilmiş iş iptal edilemez.');

    const odeme = await db.odeme.findUnique({ where: { ilan_id } });
    const iade = iadeTutariBelirle({ odemeDurumu: odeme?.durum ?? null, tutar: odeme ? Number(odeme.tutar) : null, taraf, girilen: yol === 'dogrudan' ? Number(odeme?.tutar ?? 0) : girdi.iade_tutari });

    if (yol === 'dogrudan') {
      await db.$transaction(async (tx) => {
        await tx.iptalTalebi.create({ data: { ilan_id, talep_eden_id: kullanici_id, taraf, neden, asama, iade_tutari: iade, durum: 'onaylandi', yanitlayan_id: kullanici_id, yanit_tarihi: new Date(), yanit_notu: 'Taşıma başlamadığı için doğrudan iptal.' } });
        await uygula(tx, ilan, kabul, iade, neden);
      });
      return { sonuc: 'iptal_edildi' as const };
    }

    const bekleyenVar = await db.iptalTalebi.findFirst({ where: { ilan_id, durum: 'beklemede' } });
    if (bekleyenVar) throw new HttpError(409, 'Bu iş için yanıt bekleyen bir iptal talebi zaten var.');
    const talep = await db.iptalTalebi.create({ data: { ilan_id, talep_eden_id: kullanici_id, taraf, neden, asama, iade_tutari: iade } });

    const karsi = taraf === 'isveren' ? await teklifTarafiKullanicilari(kabul, TASIYICI_IZNI) : [ilan.isveren_id];
    for (const alici of new Set(karsi)) {
      await BildirimService.olustur({
        kullanici_id: alici, tip: 'iptal', baslik: 'İptal talebi',
        mesaj: `"${ilan.baslik}" işi için ${taraf === 'isveren' ? 'işveren' : 'taşıyıcı'} iptal talep etti. Neden: ${neden}. Yanıtınız bekleniyor.`, link: `/ilanlar/${ilan_id}`
      });
    }
    return { sonuc: 'talep_olusturuldu' as const, talep_id: talep.id };
  }

  // Karşı taraf onaylar veya reddeder
  static async yanitla(talep_id: string, kullanici_id: string, girdi: { karar?: unknown; not?: unknown }) {
    const talep = await db.iptalTalebi.findUnique({ where: { id: talep_id } });
    if (!talep) throw new HttpError(404, 'İptal talebi bulunamadı.');
    const { ilan, kabul, taraf } = await baglam(talep.ilan_id, kullanici_id);
    if (!kabul) throw new HttpError(400, 'Kabul edilmiş bir teklif bulunamadı.');
    if (talep.taraf === taraf) throw new HttpError(403, 'Talebi yalnızca karşı taraf yanıtlayabilir.');
    if (talep.durum !== 'beklemede') throw new HttpError(409, 'Bu talep zaten yanıtlanmış.');
    const karar = girdi.karar;
    if (karar !== 'onayla' && karar !== 'reddet') throw new HttpError(400, 'Karar "onayla" ya da "reddet" olmalı.');
    const yanitNotu = typeof girdi.not === 'string' ? girdi.not.trim().slice(0, 500) || null : null;

    await db.$transaction(async (tx) => {
      const g = await tx.iptalTalebi.updateMany({
        where: { id: talep_id, durum: 'beklemede' },
        data: { durum: karar === 'onayla' ? 'onaylandi' : 'reddedildi', yanitlayan_id: kullanici_id, yanit_tarihi: new Date(), yanit_notu: yanitNotu }
      });
      if (g.count !== 1) throw new HttpError(409, 'Bu talep zaten yanıtlanmış.');
      if (karar === 'onayla') {
        await uygula(tx, ilan, kabul, talep.iade_tutari === null ? null : Number(talep.iade_tutari), talep.neden);
      } else {
        await BildirimService.olustur({
          kullanici_id: talep.talep_eden_id, tip: 'iptal', baslik: 'İptal talebiniz reddedildi',
          mesaj: `"${ilan.baslik}" işi için iptal talebiniz reddedildi.${yanitNotu ? ` Not: ${yanitNotu}` : ''} İş devam ediyor.`, link: `/ilanlar/${ilan.id}`
        }, tx);
      }
    });
    return { sonuc: karar === 'onayla' ? 'iptal_edildi' as const : 'reddedildi' as const };
  }

  static async geriCek(talep_id: string, kullanici_id: string) {
    const talep = await db.iptalTalebi.findUnique({ where: { id: talep_id } });
    if (!talep) throw new HttpError(404, 'İptal talebi bulunamadı.');
    await baglam(talep.ilan_id, kullanici_id);
    if (talep.talep_eden_id !== kullanici_id) throw new HttpError(403, 'Talebi yalnızca talebi yapan geri çekebilir.');
    const g = await db.iptalTalebi.updateMany({ where: { id: talep_id, durum: 'beklemede' }, data: { durum: 'geri_cekildi', yanit_tarihi: new Date() } });
    if (g.count !== 1) throw new HttpError(409, 'Bu talep artık beklemede değil.');
    return { sonuc: 'geri_cekildi' as const };
  }
}
