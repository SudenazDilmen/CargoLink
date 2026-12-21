import db from '../config/db.js';
import { BildirimService } from './bildirimService.js';
import { belgeTurleri } from '../config/belgeTurleri.js';
import { sureSeviyesi } from '../utils/belgeSure.js';

export interface SureSonucu { incelenen: number; yeni_bildirim: number; atlanan_tekrar: number }

// Zamanlanmış süre kontrolü. Yalnızca GÜNCEL ve ONAYLI sürümler, geçerlilik tarihi olan ve süre takibi gereken türler taranır.
// Idempotent: aynı belge sürümü için aynı seviyede ikinci bildirim açılmaz (hem sure_uyari_seviyesi hem bildirim tekrar anahtarı ile).
export async function sureKontrolu(simdi: number = Date.now()): Promise<SureSonucu> {
  const sonuc: SureSonucu = { incelenen: 0, yeni_bildirim: 0, atlanan_tekrar: 0 };
  const adaylar = await db.belge.findMany({
    where: { kapsam: { not: 'ilan' }, durum: 'onaylandi', guncel_surum: true, yerine_gecen_id: null, gecerlilik_tarihi: { not: null } },
    include: {
      tasiyici_profil: { select: { kullanici_id: true } },
      sirket: { select: { id: true, unvan: true } },
      arac: { select: { plaka: true, sirket_id: true } }
    }
  });

  for (const b of adaylar) {
    if (!belgeTurleri().sureTakipli(b.belge_turu)) continue;
    sonuc.incelenen++;
    const seviye = sureSeviyesi(b.gecerlilik_tarihi, simdi);
    if (seviye === 0 || seviye <= b.sure_uyari_seviyesi) continue;   // sorun yok ya da bu seviye zaten bildirildi

    // Alıcılar: sorumlu kişi varsa yalnızca o; yoksa belge sahibi/yükleyen ve şirket belge yetkilileri
    const alicilar = new Set<string>();
    if (b.sorumlu_id) alicilar.add(b.sorumlu_id);
    else {
      if (b.kullanici_id) alicilar.add(b.kullanici_id);
      if (b.tasiyici_profil?.kullanici_id) alicilar.add(b.tasiyici_profil.kullanici_id);
      const sirketId = b.sirket_id ?? b.arac?.sirket_id;
      if (sirketId) {
        const yetkililer = await db.sirketUyesi.findMany({
          where: { sirket_id: sirketId, aktif: true, rol: { in: b.kapsam === 'arac' ? ['sahip', 'yonetici', 'belge_sorumlusu', 'filo_yoneticisi'] : ['sahip', 'yonetici', 'belge_sorumlusu'] } }, select: { kullanici_id: true }
        });
        yetkililer.forEach(y => alicilar.add(y.kullanici_id));
      }
    }

    const etiket = belgeTurleri().etiket(b.belge_turu);
    const nesne = b.arac?.plaka ? ` (${b.arac.plaka})` : '';
    const tarih = b.gecerlilik_tarihi!.toISOString().slice(0, 10);
    for (const kullanici_id of alicilar) {
      const olustu = await BildirimService.olustur({
        kullanici_id, tip: seviye === 2 ? 'belge_doldu' : 'belge_yaklasiyor',
        baslik: seviye === 2 ? 'Belge süresi doldu' : 'Belge süresi yaklaşıyor',
        mesaj: seviye === 2 ? `${etiket}${nesne} belgenizin süresi ${tarih} tarihinde doldu. Yeni sürümü yükleyin.`
                            : `${etiket}${nesne} belgenizin süresi ${tarih} tarihinde dolacak.`,
        link: '/belgelerim',
        anahtar: `belge_sure:${b.id}:${seviye}`          // aynı sürüm + aynı seviye = tek bildirim
      });
      if (olustu === true) sonuc.yeni_bildirim++; else sonuc.atlanan_tekrar++;
    }
    await db.belge.update({ where: { id: b.id }, data: { sure_uyari_seviyesi: seviye, sure_uyarisi_gonderildi: true } });
  }
  return sonuc;
}

// Sunucu açıkken günde bir (ve açılışta bir kez) çalışır. Test ortamında başlatılmaz.
export function sureKontroluBaslat(araligiMs: number = 6 * 60 * 60 * 1000) {
  if (process.env.NODE_ENV === 'test' || process.env.BELGE_SURE_KONTROLU === 'kapali') return null;
  const calistir = () => sureKontrolu().then(
    (s) => { if (s.yeni_bildirim) console.log(`[belge-sure] ${s.yeni_bildirim} bildirim gönderildi.`); },
    (h) => console.error('[belge-sure] kontrol başarısız:', h instanceof Error ? h.message : h)
  );
  setTimeout(calistir, 15_000).unref();
  return setInterval(calistir, araligiMs).unref();
}
