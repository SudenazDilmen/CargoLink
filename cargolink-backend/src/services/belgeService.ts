import path from 'path';
import { depo, YUKLEME_KLASORU as DEPO_KLASORU } from '../depo/depo.js';
import { randomUUID, createHash } from 'crypto';
import type { BelgeDurumu, BelgeTuru } from '@prisma/client';
import { tasimaErisimi } from './tasimaYetki.js';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { analizEt } from './belgeAnaliz.js';
import { ilanKurallari, kuralBul, simdiZorunluMu } from '../config/belgeKurallari.js';
import { surumNo } from './belgeSurum.js';

export const MAX_BOYUT = 5 * 1024 * 1024; // 5 MB
const YAKLASAN_GUN = 30;
export const YUKLEME_KLASORU = DEPO_KLASORU; // geriye dönük uyumluluk (yerel sürücü klasörü)

interface Kullanici { id: string; rol: string }

// Dosya türü istemcinin söylediğine değil, dosyanın ilk baytlarına (magic bytes) göre belirlenir
export function dosyaTuruBul(tampon: Buffer): { mime: string; uzanti: string } | null {
  if (tampon.length > 5 && tampon.subarray(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', uzanti: 'pdf' };
  if (tampon.length > 8 && tampon.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', uzanti: 'png' };
  if (tampon.length > 3 && tampon[0] === 0xff && tampon[1] === 0xd8 && tampon[2] === 0xff) return { mime: 'image/jpeg', uzanti: 'jpg' };
  return null;
}

export function gecerlilikDurumu(tarih: Date | null): 'gecerli' | 'yaklasiyor' | 'dolmus' | null {
  if (!tarih) return null;
  const simdi = Date.now();
  if (tarih.getTime() + 24 * 60 * 60 * 1000 <= simdi) return 'dolmus';
  if (tarih.getTime() - simdi <= YAKLASAN_GUN * 24 * 60 * 60 * 1000) return 'yaklasiyor';
  return 'gecerli';
}

async function baglam(ilan_id: string, kullanici: Kullanici) {
  const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
  if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
  const kabul = await db.teklif.findFirst({
    where: { ilan_id, durum: 'kabul_edildi' },
    include: { tasiyici: { select: { id: true, ad: true, soyad: true, tasiyici_profil: { select: { plaka: true } } } } }
  });
  let rol: 'isveren' | 'tasiyici' | 'admin';
  if (kullanici.rol === 'admin') rol = 'admin';
  else if (ilan.isveren_id === kullanici.id) rol = 'isveren';
  else if (await tasimaErisimi(kabul, kullanici.id)) rol = 'tasiyici';
  else throw new HttpError(403, 'Bu ilanın belgelerine erişim yetkiniz yok.');
  return { ilan, kabul, rol };
}

export class BelgeService {

  // Kontrol listesi: ilana göre dinamik belge listesi + yüklenen belgeler + durumlar
  static async kontrolListesi(ilan_id: string, kullanici: Kullanici) {
    const { ilan, kabul, rol } = await baglam(ilan_id, kullanici);

    const belgeler = await db.belge.findMany({
      where: { kapsam: 'ilan', ilan_id }, orderBy: { yuklenme_tarihi: 'desc' },
      include: { yukleyen: { select: { ad: true, soyad: true } } }
    });

    await BelgeService.sureUyarilari(belgeler, ilan.baslik, ilan_id);

    const liste = ilanKurallari(ilan.uluslararasi).map(k => {
      const buTur = belgeler.filter(b => b.belge_turu === k.tur);
      const son = buTur[0] ?? null;
      const zorunlu = simdiZorunluMu(k, ilan.tasima_durumu);
      let durum: 'eksik' | 'yuklenmedi' | 'beklemede' | 'onaylandi' | 'reddedildi' | 'suresi_dolmus';
      if (!son) durum = zorunlu ? 'eksik' : 'yuklenmedi';
      else if (son.durum === 'reddedildi') durum = zorunlu ? 'eksik' : 'reddedildi';
      else if (gecerlilikDurumu(son.gecerlilik_tarihi) === 'dolmus') durum = 'suresi_dolmus';
      else durum = son.durum;
      if (son?.durum === 'reddedildi') durum = 'reddedildi';

      return {
        tur: k.tur, etiket: k.etiket, yukleyen: k.yukleyen, zorunlu,
        gecerlilik_gerekli: k.gecerlilik_gerekli,
        sadece_uluslararasi: !!k.sadece_uluslararasi,
        yukleyebilir: rol === k.yukleyen && ['eslesme', 'tamamlandi'].includes(ilan.durum),
        durum,
        belgeler: buTur.map(b => ({
          id: b.id, dosya_adi: b.dosya_adi, mime: b.mime, boyut: b.boyut,
          durum: b.durum, red_aciklamasi: b.red_aciklamasi,
          gecerlilik_tarihi: b.gecerlilik_tarihi,
          gecerlilik_durumu: gecerlilikDurumu(b.gecerlilik_tarihi),
          on_kontrol: b.on_kontrol,
          yukleyen: b.yukleyen ? `${b.yukleyen.ad} ${b.yukleyen.soyad}` : '-',
          surum_no: b.surum_no,
          yuklenme_tarihi: b.yuklenme_tarihi
        }))
      };
    });

    const ozet = {
      zorunlu_toplam: liste.filter(l => l.zorunlu).length,
      eksik: liste.filter(l => l.durum === 'eksik').length,
      reddedilen: liste.filter(l => l.durum === 'reddedildi').length,
      suresi_dolmus: liste.filter(l => l.durum === 'suresi_dolmus').length,
      beklemede: liste.filter(l => l.durum === 'beklemede').length
    };

    return {
      rol, ilan: { id: ilan.id, baslik: ilan.baslik, durum: ilan.durum, uluslararasi: ilan.uluslararasi, tasima_durumu: ilan.tasima_durumu },
      taşiyici_var: !!kabul, liste, ozet
    };
  }

  // Yaklaşan / dolan geçerlilik tarihleri için yükleyene (bir kez) bildirim
  private static async sureUyarilari(
    belgeler: { id: string; belge_turu: BelgeTuru; yukleyen_id: string | null; gecerlilik_tarihi: Date | null; durum: BelgeDurumu; sure_uyarisi_gonderildi: boolean }[],
    baslik: string, ilan_id: string
  ) {
    for (const b of belgeler) {
      if (b.sure_uyarisi_gonderildi || b.durum === 'reddedildi') continue;
      const gd = gecerlilikDurumu(b.gecerlilik_tarihi);
      if (gd !== 'yaklasiyor' && gd !== 'dolmus') continue;
      const etiket = kuralBul(b.belge_turu)?.etiket ?? b.belge_turu;
      b.sure_uyarisi_gonderildi = true;
      await db.belge.update({ where: { id: b.id }, data: { sure_uyarisi_gonderildi: true } });
      if (!b.yukleyen_id) continue;
      await BildirimService.olustur({
        kullanici_id: b.yukleyen_id, tip: 'belge_sure',
        baslik: gd === 'dolmus' ? 'Belgenin süresi dolmuş' : 'Belgenin süresi yaklaşıyor',
        mesaj: `"${baslik}" işindeki ${etiket} belgesinin geçerlilik tarihi ${gd === 'dolmus' ? 'dolmuş' : 'yaklaşıyor'}. Güncel belgeyi yükleyin.`,
        link: `/ilanlar/${ilan_id}`
      });
    }
  }

  static async yukle(ilan_id: string, kullanici: Kullanici, girdi: {
    belge_turu?: string; dosya_adi?: string; icerik_base64?: string; gecerlilik_tarihi?: string | null; ocr_metin?: string | null;
  }) {
    const { ilan, kabul, rol } = await baglam(ilan_id, kullanici);
    if (rol === 'admin') throw new HttpError(403, 'Yönetici belge yüklemez, yalnızca inceler.');
    if (!['eslesme', 'tamamlandi'].includes(ilan.durum)) throw new HttpError(400, 'Belge yalnızca eşleşmiş işlere yüklenebilir.');

    const kural = kuralBul(String(girdi.belge_turu));
    if (!kural) throw new HttpError(400, 'Geçersiz belge türü.');
    if (kural.sadece_uluslararasi && !ilan.uluslararasi) throw new HttpError(400, 'Bu belge yalnızca uluslararası taşımalar için geçerlidir.');
    if (kural.yukleyen !== rol) throw new HttpError(403, `Bu belgeyi yalnızca ${kural.yukleyen === 'isveren' ? 'işveren' : 'taşıyıcı'} yükleyebilir.`);

    if (!girdi.icerik_base64 || typeof girdi.icerik_base64 !== 'string') throw new HttpError(400, 'Dosya bulunamadı.');
    const ham = girdi.icerik_base64.replace(/^data:[^;]+;base64,/, '');
    const tampon = Buffer.from(ham, 'base64');
    if (tampon.length === 0) throw new HttpError(400, 'Dosya boş.');
    if (tampon.length > MAX_BOYUT) throw new HttpError(400, 'Dosya 5 MB sınırını aşıyor.');
    const tur = dosyaTuruBul(tampon);
    if (!tur) throw new HttpError(400, 'Yalnızca PDF, JPG ve PNG dosyaları kabul edilir.');

    let gecerlilik: Date | null = null;
    if (girdi.gecerlilik_tarihi) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(girdi.gecerlilik_tarihi)) throw new HttpError(400, 'Geçerlilik tarihi YYYY-AA-GG biçiminde olmalı.');
      gecerlilik = new Date(girdi.gecerlilik_tarihi + 'T00:00:00.000Z');
      if (Number.isNaN(gecerlilik.getTime())) throw new HttpError(400, 'Geçersiz geçerlilik tarihi.');
    }
    if (kural.gecerlilik_gerekli && !gecerlilik) throw new HttpError(400, 'Bu belge için son geçerlilik tarihi girilmelidir.');

    const adTemiz = path.basename(String(girdi.dosya_adi || 'belge')).replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 120) || 'belge';
    const depoAdi = `${randomUUID()}.${tur.uzanti}`;
    await (await depo()).yaz(depoAdi, tampon, tur.mime);

    // OCR metni saklanmaz (kişisel veri); yalnızca çıkarılan ön kontrol özeti saklanır
    const onKontrol = analizEt(girdi.ocr_metin, {
      beklenen_tur: kural.tur,
      plaka: kabul?.tasiyici.tasiyici_profil?.plaka ?? null,
      cikis_sehri: ilan.cikis_sehri,
      varis_sehri: ilan.varis_sehri,
      girilen_gecerlilik: girdi.gecerlilik_tarihi ?? null
    });

    const belge = await db.belge.create({
      data: {
        kapsam: 'ilan', surum_no: await surumNo({ kapsam: 'ilan', ilan_id }, kural.tur),
        ilan_id, yukleyen_id: kullanici.id, belge_turu: kural.tur,
        dosya_adi: adTemiz, dosya_yolu: depoAdi, mime: tur.mime, boyut: tampon.length,
        gecerlilik_tarihi: gecerlilik, on_kontrol: onKontrol as any,
        dosya_hash: createHash('sha256').update(tampon).digest('hex')
      }
    });

    // Yöneticilere inceleme bildirimi
    const adminler = await db.kullanici.findMany({ where: { rol: 'admin', aktif: true }, select: { id: true } });
    for (const a of adminler) {
      await BildirimService.olustur({ kullanici_id: a.id, tip: 'belge_inceleme', baslik: 'İncelenecek belge', mesaj: `"${ilan.baslik}" işine ${kural.etiket} yüklendi.`, link: '/admin/belgeler' });
    }
    return { id: belge.id, durum: belge.durum, on_kontrol: onKontrol };
  }

  static async dosyaGetir(belge_id: string, kullanici: Kullanici) {
    const belge = await db.belge.findUnique({ where: { id: belge_id } });
    if (!belge || belge.kapsam !== 'ilan' || !belge.ilan_id) throw new HttpError(404, 'Belge bulunamadı.');
    await baglam(belge.ilan_id, kullanici); // yetki kontrolü
    return { anahtar: belge.dosya_yolu, mime: belge.mime, ad: belge.dosya_adi };
  }

  // İşveren taşıma türünü seçer (yurt içi / uluslararası) → belge listesi buna göre değişir
  static async tasimaTuruGuncelle(ilan_id: string, kullanici: Kullanici, uluslararasi: unknown) {
    const { ilan, rol } = await baglam(ilan_id, kullanici);
    if (rol !== 'isveren') throw new HttpError(403, 'Taşıma türünü yalnızca ilan sahibi değiştirebilir.');
    if (typeof uluslararasi !== 'boolean') throw new HttpError(400, 'Geçersiz değer.');
    await db.ilan.update({ where: { id: ilan.id }, data: { uluslararasi } });
    return { uluslararasi };
  }

  // ---- Yönetici ----
  static async adminListe(kullanici: Kullanici, durum?: string) {
    if (kullanici.rol !== 'admin') throw new HttpError(403, 'Yalnızca yönetici.');
    const where = { kapsam: 'ilan' as const, ...(durum && ['beklemede', 'onaylandi', 'reddedildi'].includes(durum) ? { durum: durum as BelgeDurumu } : {}) };
    const belgeler = await db.belge.findMany({
      where, orderBy: { yuklenme_tarihi: 'desc' }, take: 200,
      include: { yukleyen: { select: { ad: true, soyad: true, rol: true } }, ilan: { select: { id: true, baslik: true, cikis_sehri: true, varis_sehri: true } } }
    });
    return belgeler.map(b => ({
      id: b.id, ilan: b.ilan, belge_turu: b.belge_turu, etiket: kuralBul(b.belge_turu)?.etiket ?? b.belge_turu,
      dosya_adi: b.dosya_adi, mime: b.mime, durum: b.durum, red_aciklamasi: b.red_aciklamasi,
      gecerlilik_tarihi: b.gecerlilik_tarihi, gecerlilik_durumu: gecerlilikDurumu(b.gecerlilik_tarihi),
      on_kontrol: b.on_kontrol, surum_no: b.surum_no, yukleyen: b.yukleyen ? `${b.yukleyen.ad} ${b.yukleyen.soyad}` : '-', yukleyen_rol: b.yukleyen?.rol ?? null,
      yuklenme_tarihi: b.yuklenme_tarihi
    }));
  }

  static async karar(belge_id: string, kullanici: Kullanici, karar: unknown, aciklama: unknown) {
    if (kullanici.rol !== 'admin') throw new HttpError(403, 'Yalnızca yönetici belge kararı verebilir.');
    if (karar !== 'onaylandi' && karar !== 'reddedildi') throw new HttpError(400, 'Karar "onaylandi" ya da "reddedildi" olmalı.');
    const metin = typeof aciklama === 'string' ? aciklama.trim().slice(0, 1000) : '';
    if (karar === 'reddedildi' && metin.length < 3) throw new HttpError(400, 'Reddetme nedeni yazılmalıdır.');

    const belge = await db.belge.findUnique({ where: { id: belge_id }, include: { ilan: { select: { id: true, baslik: true } } } });
    if (!belge || belge.kapsam !== 'ilan' || !belge.ilan) throw new HttpError(404, 'Belge bulunamadı.');
    if (belge.durum !== 'beklemede') throw new HttpError(400, 'Bu belge için zaten karar verilmiş.');

    const etiket = kuralBul(belge.belge_turu)?.etiket ?? belge.belge_turu;
    await db.belge.update({
      where: { id: belge_id },
      data: { durum: karar, red_aciklamasi: karar === 'reddedildi' ? metin : null, inceleyen_id: kullanici.id, inceleme_tarihi: new Date() }
    });
    if (belge.yukleyen_id) await BildirimService.olustur({
      kullanici_id: belge.yukleyen_id,
      tip: karar === 'onaylandi' ? 'belge_onay' : 'belge_red',
      baslik: karar === 'onaylandi' ? 'Belge onaylandı' : 'Belge reddedildi',
      mesaj: karar === 'onaylandi'
        ? `"${belge.ilan.baslik}" işindeki ${etiket} belgeniz onaylandı.`
        : `"${belge.ilan.baslik}" işindeki ${etiket} belgeniz reddedildi: ${metin}`,
      link: `/ilanlar/${belge.ilan.id}`
    });
    return { id: belge_id, durum: karar };
  }

  // Zorunlu belgesi eksik olan taraflara hatırlatma (yönetici butonu ya da taşıma başlarken otomatik)
  static async eksikBildir(ilan_id: string) {
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    const kabul = await db.teklif.findFirst({ where: { ilan_id, durum: 'kabul_edildi' }, select: { tasiyici_id: true } });
    const belgeler = await db.belge.findMany({ where: { kapsam: 'ilan', ilan_id, durum: { not: 'reddedildi' } }, select: { belge_turu: true } });
    const var_ = new Set(belgeler.map(b => b.belge_turu));

    const eksikler = ilanKurallari(ilan.uluslararasi).filter(k => simdiZorunluMu(k, ilan.tasima_durumu) && !var_.has(k.tur));
    const hedefler: [string | undefined, 'isveren' | 'tasiyici'][] = [[ilan.isveren_id, 'isveren'], [kabul?.tasiyici_id, 'tasiyici']];
    let gonderilen = 0;
    for (const [uid, rol] of hedefler) {
      if (!uid) continue;
      const bunlar = eksikler.filter(e => e.yukleyen === rol);
      if (bunlar.length === 0) continue;
      await BildirimService.olustur({
        kullanici_id: uid, tip: 'belge_eksik', baslik: 'Eksik belge uyarısı',
        mesaj: `"${ilan.baslik}" işinde eksik belge(ler): ${bunlar.map(b => b.etiket).join(', ')}.`, link: `/ilanlar/${ilan.id}`
      });
      gonderilen++;
    }
    return { eksik_sayisi: eksikler.length, bildirim_gonderilen: gonderilen };
  }
}
