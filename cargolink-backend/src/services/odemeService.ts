import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { teklifTarafindaMi, teklifTarafiKullanicilari } from './teklifTarafi.js';

// SİMÜLASYON: bu servis gerçek para hareketi yapmaz, yalnızca emanet durumunu takip eder.

async function baglam(ilan_id: string, kullanici_id: string) {
  const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
  if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');

  const kabul = await db.teklif.findFirst({ where: { ilan_id, durum: 'kabul_edildi' } });

  const isverenMi = ilan.isveren_id === kullanici_id;
  // Ödeme şirkete bağlıdır: görüntüleme yetkisi ('odeme.gor': sahip ve yönetici), teklifi giren kişiye değil şirketteki güncel role bağlıdır.
  // Operasyon ve filo yöneticisi ödemeyi göremez.
  const tasiyiciMi = !!kabul && await teklifTarafindaMi(kullanici_id, kabul, 'odeme.gor');
  if (!isverenMi && !tasiyiciMi) throw new HttpError(403, 'Bu ilanın ödeme bilgisini görme yetkiniz yok.');

  return { ilan, kabul, isverenMi };
}

const sade = (o: { id: string; tutar: unknown; durum: string; olusturma_tarihi: Date; serbest_tarihi: Date | null; iade_tutari?: unknown; iade_tarihi?: Date | null }) => ({
  id: o.id,
  tutar: Number(o.tutar),
  durum: o.durum,
  olusturma_tarihi: o.olusturma_tarihi,
  serbest_tarihi: o.serbest_tarihi,
  iade_tutari: o.iade_tutari === null || o.iade_tutari === undefined ? null : Number(o.iade_tutari),
  iade_tarihi: o.iade_tarihi ?? null
});

export class OdemeService {

  static async durum(ilan_id: string, kullanici_id: string) {
    const { kabul, isverenMi } = await baglam(ilan_id, kullanici_id);
    const odeme = await db.odeme.findUnique({ where: { ilan_id } });
    return {
      rol: isverenMi ? 'isveren' : 'tasiyici',
      tutar: kabul ? Number(kabul.teklif_fiyat) : null,
      odeme: odeme ? sade(odeme) : null
    };
  }

  // İşveren: kabul edilen teklif tutarını emanete alır
  static async emanteAl(ilan_id: string, kullanici_id: string) {
    const { ilan, kabul, isverenMi } = await baglam(ilan_id, kullanici_id);
    if (!isverenMi) throw new HttpError(403, 'Ödemeyi yalnızca ilan sahibi emanete alabilir.');
    if (ilan.durum !== 'eslesme') throw new HttpError(400, 'Ödeme yalnızca eşleşmiş ve devam eden işler için emanete alınabilir.');
    if (!kabul) throw new HttpError(400, 'Kabul edilmiş bir teklif bulunamadı.');

    const mevcut = await db.odeme.findUnique({ where: { ilan_id } });
    if (mevcut) throw new HttpError(409, 'Bu ilan için ödeme zaten emanete alınmış.');

    const odeme = await db.$transaction(async (tx) => {
      const yeni = await tx.odeme.create({
        data: {
          ilan_id,
          teklif_id: kabul.id,
          isveren_id: kullanici_id,
          tasiyici_id: kabul.tasiyici_id,
          sirket_id: kabul.sirket_id,
          tutar: kabul.teklif_fiyat
        }
      });
      for (const alici of await teklifTarafiKullanicilari(kabul, 'odeme.gor')) {
        await BildirimService.olustur({
          kullanici_id: alici,
          tip: 'odeme_emanette',
          baslik: 'Ödeme emanete alındı',
          mesaj: `"${ilan.baslik}" işi için ${Number(kabul.teklif_fiyat).toLocaleString('tr-TR')} ₺ emanete alındı. İş tamamlanınca şirketinize aktarılır.`,
          link: `/ilanlar/${ilan_id}`
        }, tx);
      }
      return yeni;
    }).catch((hata: any) => {
      // Aynı anda iki istek gelirse unique kısıtı ikincisini reddeder
      if (hata?.code === 'P2002') throw new HttpError(409, 'Bu ilan için ödeme zaten emanete alınmış.');
      throw hata;
    });

    return sade(odeme);
  }

  // İşveren: iş tamamlandıktan sonra emanetteki ödemeyi taşıyıcıya serbest bırakır
  static async serbestBirak(ilan_id: string, kullanici_id: string) {
    const { ilan, isverenMi } = await baglam(ilan_id, kullanici_id);
    if (!isverenMi) throw new HttpError(403, 'Ödemeyi yalnızca ilan sahibi serbest bırakabilir.');
    if (ilan.durum !== 'tamamlandi') throw new HttpError(400, 'Ödeme, iş tamamlanmadan serbest bırakılamaz.');

    const odeme = await db.odeme.findUnique({ where: { ilan_id } });
    if (!odeme) throw new HttpError(404, 'Bu ilan için emanete alınmış ödeme yok.');

    const guncel = await db.$transaction(async (tx) => {
      // Koşullu güncelleme: yalnızca hâlâ emanetteyse serbest bırakılır (çift tıklamaya karşı)
      const sonuc = await tx.odeme.updateMany({
        where: { id: odeme.id, durum: 'emanette' },
        data: { durum: 'serbest_birakildi', serbest_tarihi: new Date() }
      });
      if (sonuc.count === 0) throw new HttpError(409, 'Bu ödeme zaten serbest bırakılmış.');

      for (const alici of await teklifTarafiKullanicilari({ tasiyici_id: odeme.tasiyici_id, sirket_id: odeme.sirket_id }, 'odeme.gor')) {
        await BildirimService.olustur({
          kullanici_id: alici,
          tip: 'odeme_serbest',
          baslik: 'Ödemeniz serbest bırakıldı',
          mesaj: `"${ilan.baslik}" işi için ${Number(odeme.tutar).toLocaleString('tr-TR')} ₺ ödemeniz serbest bırakıldı.`,
          link: `/ilanlar/${ilan_id}`
        }, tx);
      }

      return tx.odeme.findUniqueOrThrow({ where: { id: odeme.id } });
    });

    return sade(guncel);
  }
}
