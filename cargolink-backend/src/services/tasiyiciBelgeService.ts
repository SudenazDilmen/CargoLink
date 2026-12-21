import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID, createHash } from 'crypto';
import type { BelgeDurumu } from '@prisma/client';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { analizEt } from './belgeAnaliz.js';
import { profilKurallari, sirketKurallari, kuralBul } from '../config/belgeKurallari.js';
import { izinVarMi } from '../config/izinler.js';
import { SirketService } from './sirketService.js';
import { MAX_BOYUT, YUKLEME_KLASORU, dosyaTuruBul, gecerlilikDurumu } from './belgeService.js';

interface Kullanici { id: string; rol: string }

async function profilBul(kullanici_id: string) {
  const profil = await db.tasiyiciProfil.findUnique({
    where: { kullanici_id },
    include: { kullanici: { select: { ad: true, soyad: true } } }
  });
  if (!profil) throw new HttpError(404, 'Taşıyıcı profili bulunamadı.');
  return profil;
}

type BelgeSatiri = { belge_turu: string; durum: BelgeDurumu; gecerlilik_tarihi: Date | null; yuklenme_tarihi: Date };

// Bir tür için "geçerli" sayılan belge: onaylı ve süresi dolmamış en az bir kayıt
function turGecerliMi(belgeler: BelgeSatiri[], tur: string) {
  return belgeler.some(b => b.belge_turu === tur && b.durum === 'onaylandi' && gecerlilikDurumu(b.gecerlilik_tarihi) !== 'dolmus');
}

// Taşıyıcı onayı: tüm zorunlu profil belgeleri onaylı ve süresi geçerli ise true. Bayrak veritabanına da yazılır.
export async function onayHesapla(profil_id: string) {
  const profil = await db.tasiyiciProfil.findUnique({ where: { id: profil_id }, select: { onaylandi: true, kullanici_id: true } });
  const uyelik = profil ? await SirketService.uyelikBul(profil.kullanici_id) : null;
  const kurumsal = uyelik?.sirket_tur === 'kurumsal';

  const belgeler = await db.tasiyiciBelgesi.findMany({ where: { tasiyici_profil_id: profil_id } });
  // Kurumsal hesapta şirket belgeleri (vergi levhası, ticaret sicil) de zorunludur
  const gerekli = [...profilKurallari(), ...(kurumsal ? sirketKurallari() : [])].filter(k => k.zorunlu);
  const eksikler = gerekli.filter(k => !turGecerliMi(belgeler, k.tur)).map(k => k.etiket);
  const onayli = eksikler.length === 0;

  if (uyelik && uyelik.onaylandi !== onayli) {
    await db.sirket.update({ where: { id: uyelik.sirket_id }, data: { onaylandi: onayli } });
  }
  if (profil && profil.onaylandi !== onayli) {
    await db.tasiyiciProfil.update({ where: { id: profil_id }, data: { onaylandi: onayli } });
    await BildirimService.olustur({
      kullanici_id: profil.kullanici_id, tip: onayli ? 'hesap_onay' : 'hesap_onay_kalkti',
      baslik: onayli ? 'Hesabınız onaylandı' : 'Hesap onayınız kalktı',
      mesaj: onayli ? 'Zorunlu belgeleriniz doğrulandı. Artık tekliflerde "Onaylı taşıyıcı" olarak görünürsünüz.'
        : `Şu belgeler eksik ya da süresi dolmuş: ${eksikler.join(', ')}. Teklif verebilmek için güncelleyin.`,
      link: '/belgelerim'
    });
  }
  return { onayli, eksikler };
}

export class TasiyiciBelgeService {

  // Teklif vermeden önce çağrılır
  static async onayiDogrula(kullanici_id: string) {
    const profil = await db.tasiyiciProfil.findUnique({ where: { kullanici_id }, select: { id: true } });
    if (!profil) throw new HttpError(404, 'Taşıyıcı profili bulunamadı.');
    const { onayli, eksikler } = await onayHesapla(profil.id);
    if (!onayli) {
      throw new HttpError(403, `Teklif verebilmek için hesabınızın onaylanması gerekir. Eksik/onaysız belgeler: ${eksikler.join(', ')}. "Belgelerim" sayfasından yükleyin.`);
    }
  }

  static async liste(kullanici: Kullanici) {
    const profil = await profilBul(kullanici.id);
    const belgeler = await db.tasiyiciBelgesi.findMany({ where: { tasiyici_profil_id: profil.id }, orderBy: { yuklenme_tarihi: 'desc' } });

    // Süre uyarıları (bir kez)
    for (const b of belgeler) {
      if (b.sure_uyarisi_gonderildi || b.durum === 'reddedildi') continue;
      const gd = gecerlilikDurumu(b.gecerlilik_tarihi);
      if (gd !== 'yaklasiyor' && gd !== 'dolmus') continue;
      b.sure_uyarisi_gonderildi = true;
      await db.tasiyiciBelgesi.update({ where: { id: b.id }, data: { sure_uyarisi_gonderildi: true } });
      await BildirimService.olustur({
        kullanici_id: kullanici.id, tip: 'belge_sure',
        baslik: gd === 'dolmus' ? 'Belgenizin süresi dolmuş' : 'Belgenizin süresi yaklaşıyor',
        mesaj: `${kuralBul(b.belge_turu)?.etiket ?? b.belge_turu} belgenizin geçerlilik tarihi ${gd === 'dolmus' ? 'dolmuş' : 'yaklaşıyor'}. Güncel belgeyi yükleyin.`,
        link: '/belgelerim'
      });
    }

    const { onayli, eksikler } = await onayHesapla(profil.id);

    const uyelik = await SirketService.uyelikBul(kullanici.id);
    const kurallar = [...(uyelik?.sirket_tur === 'kurumsal' ? sirketKurallari() : []), ...profilKurallari()];
    const kalemler = kurallar.map(k => {
      const buTur = belgeler.filter(b => b.belge_turu === k.tur);
      const son = buTur[0] ?? null;
      let durum: 'eksik' | 'yuklenmedi' | 'beklemede' | 'onaylandi' | 'reddedildi' | 'suresi_dolmus';
      if (turGecerliMi(belgeler, k.tur)) durum = 'onaylandi';
      else if (!son) durum = k.zorunlu ? 'eksik' : 'yuklenmedi';
      else if (son.durum === 'beklemede') durum = 'beklemede';
      else if (son.durum === 'reddedildi') durum = 'reddedildi';
      else durum = 'suresi_dolmus';
      return {
        tur: k.tur, kapsam: k.kapsam, etiket: k.etiket, zorunlu: k.zorunlu, gecerlilik_gerekli: k.gecerlilik_gerekli, durum,
        belgeler: buTur.map(b => ({
          id: b.id, dosya_adi: b.dosya_adi, mime: b.mime, boyut: b.boyut, durum: b.durum,
          red_aciklamasi: b.red_aciklamasi, gecerlilik_tarihi: b.gecerlilik_tarihi,
          gecerlilik_durumu: gecerlilikDurumu(b.gecerlilik_tarihi), on_kontrol: b.on_kontrol, yuklenme_tarihi: b.yuklenme_tarihi
        }))
      };
    });

    return { onayli, eksikler, plaka: profil.plaka, kurumsal: uyelik?.sirket_tur === 'kurumsal', sirket_unvan: uyelik?.unvan ?? null, liste: kalemler };
  }

  static async yukle(kullanici: Kullanici, girdi: {
    belge_turu?: string; dosya_adi?: string; icerik_base64?: string; gecerlilik_tarihi?: string | null; ocr_metin?: string | null;
  }) {
    const profil = await profilBul(kullanici.id);
    const uyelik = await SirketService.uyelikBul(kullanici.id);
    if (uyelik && !izinVarMi(uyelik.sirket_rolu, 'belge.yukle')) throw new HttpError(403, 'Belge yükleme yetkiniz yok.');
    const kural = kuralBul(String(girdi.belge_turu));
    const turGecerli = kural && (kural.kapsam === 'profil' || (kural.kapsam === 'sirket' && uyelik?.sirket_tur === 'kurumsal'));
    if (!kural || !turGecerli) throw new HttpError(400, 'Geçersiz belge türü.');

    if (!girdi.icerik_base64 || typeof girdi.icerik_base64 !== 'string') throw new HttpError(400, 'Dosya bulunamadı.');
    const tampon = Buffer.from(girdi.icerik_base64.replace(/^data:[^;]+;base64,/, ''), 'base64');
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
    if (gecerlilik && gecerlilikDurumu(gecerlilik) === 'dolmus') throw new HttpError(400, 'Süresi dolmuş bir belge yüklenemez.');

    const hash = createHash('sha256').update(tampon).digest('hex');

    // Güvenilirlik: aynı dosya başka bir taşıyıcı tarafından da yüklenmiş mi? (belge paylaşımı/kopyalama işareti)
    const baskasi = await db.tasiyiciBelgesi.count({ where: { dosya_hash: hash, tasiyici_profil_id: { not: profil.id } } });
    const kendiBaska = await db.tasiyiciBelgesi.count({ where: { dosya_hash: hash, tasiyici_profil_id: profil.id, belge_turu: { not: kural.tur } } });
    const risk: string[] = [];
    if (baskasi > 0) risk.push('Bu dosya başka bir taşıyıcı hesabına da yüklenmiş. Belge kopyalanmış olabilir, dikkatle inceleyin.');
    if (kendiBaska > 0) risk.push('Aynı dosya bu hesapta farklı bir belge türü olarak da yüklenmiş.');

    const adTemiz = path.basename(String(girdi.dosya_adi || 'belge')).replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 120) || 'belge';
    const depoAdi = `${randomUUID()}.${tur.uzanti}`;
    await fs.mkdir(YUKLEME_KLASORU, { recursive: true });
    await fs.writeFile(path.join(YUKLEME_KLASORU, depoAdi), tampon, { flag: 'wx' });

    const onKontrol = {
      ...analizEt(girdi.ocr_metin, {
        beklenen_tur: kural.tur, plaka: profil.plaka,
        ad_soyad: `${profil.kullanici.ad} ${profil.kullanici.soyad}`,
        girilen_gecerlilik: girdi.gecerlilik_tarihi ?? null
      }),
      risk_uyarilari: risk
    };

    const belge = await db.tasiyiciBelgesi.create({
      data: {
        tasiyici_profil_id: profil.id, sirket_id: uyelik?.sirket_id ?? null, belge_turu: kural.tur, dosya_adi: adTemiz, dosya_yolu: depoAdi,
        mime: tur.mime, boyut: tampon.length, dosya_hash: hash, gecerlilik_tarihi: gecerlilik, on_kontrol: onKontrol as any
      }
    });

    const adminler = await db.kullanici.findMany({ where: { rol: 'admin', aktif: true }, select: { id: true } });
    for (const a of adminler) {
      await BildirimService.olustur({
        kullanici_id: a.id, tip: 'belge_inceleme', baslik: 'İncelenecek taşıyıcı belgesi',
        mesaj: `${profil.kullanici.ad} ${profil.kullanici.soyad} ${kural.etiket} yükledi.${risk.length ? ' ⚠ Risk işareti var.' : ''}`, link: '/admin/belgeler'
      });
    }
    return { id: belge.id, durum: belge.durum, on_kontrol: onKontrol };
  }

  static async dosyaGetir(belge_id: string, kullanici: Kullanici) {
    const belge = await db.tasiyiciBelgesi.findUnique({ where: { id: belge_id }, include: { tasiyici_profil: { select: { kullanici_id: true } } } });
    if (!belge) throw new HttpError(404, 'Belge bulunamadı.');
    if (kullanici.rol !== 'admin' && belge.tasiyici_profil.kullanici_id !== kullanici.id) throw new HttpError(403, 'Bu belgeye erişim yetkiniz yok.');
    const yol = path.join(YUKLEME_KLASORU, path.basename(belge.dosya_yolu));
    try { await fs.access(yol); } catch { throw new HttpError(404, 'Dosya sunucuda bulunamadı.'); }
    return { yol, mime: belge.mime, ad: belge.dosya_adi };
  }

  // ---- Yönetici ----
  static async adminListe(kullanici: Kullanici, durum?: string) {
    if (kullanici.rol !== 'admin') throw new HttpError(403, 'Yalnızca yönetici.');
    const where = durum && ['beklemede', 'onaylandi', 'reddedildi'].includes(durum) ? { durum: durum as BelgeDurumu } : {};
    const belgeler = await db.tasiyiciBelgesi.findMany({
      where, orderBy: { yuklenme_tarihi: 'desc' }, take: 200,
      include: {
        tasiyici_profil: { select: { plaka: true, kullanici: { select: { ad: true, soyad: true, telefon: true } } } },
        sirket: { select: { unvan: true, tur: true, vergi_no: true } }
      }
    });
    return belgeler.map(b => ({
      id: b.id, kapsam: 'profil', ilan: null,
      belge_turu: b.belge_turu, etiket: kuralBul(b.belge_turu)?.etiket ?? b.belge_turu,
      dosya_adi: b.dosya_adi, mime: b.mime, durum: b.durum, red_aciklamasi: b.red_aciklamasi,
      gecerlilik_tarihi: b.gecerlilik_tarihi, gecerlilik_durumu: gecerlilikDurumu(b.gecerlilik_tarihi),
      on_kontrol: b.on_kontrol,
      yukleyen: `${b.tasiyici_profil.kullanici.ad} ${b.tasiyici_profil.kullanici.soyad}`, yukleyen_rol: 'tasiyici',
      plaka: b.tasiyici_profil.plaka, sirket: b.sirket ?? null, yuklenme_tarihi: b.yuklenme_tarihi
    }));
  }

  static async karar(belge_id: string, kullanici: Kullanici, karar: unknown, aciklama: unknown) {
    if (kullanici.rol !== 'admin') throw new HttpError(403, 'Yalnızca yönetici belge kararı verebilir.');
    if (karar !== 'onaylandi' && karar !== 'reddedildi') throw new HttpError(400, 'Karar "onaylandi" ya da "reddedildi" olmalı.');
    const metin = typeof aciklama === 'string' ? aciklama.trim().slice(0, 1000) : '';
    if (karar === 'reddedildi' && metin.length < 3) throw new HttpError(400, 'Reddetme nedeni yazılmalıdır.');

    const belge = await db.tasiyiciBelgesi.findUnique({ where: { id: belge_id }, include: { tasiyici_profil: { select: { id: true, kullanici_id: true } } } });
    if (!belge) throw new HttpError(404, 'Belge bulunamadı.');
    if (belge.durum !== 'beklemede') throw new HttpError(400, 'Bu belge için zaten karar verilmiş.');

    const etiket = kuralBul(belge.belge_turu)?.etiket ?? belge.belge_turu;
    await db.tasiyiciBelgesi.update({
      where: { id: belge_id },
      data: { durum: karar, red_aciklamasi: karar === 'reddedildi' ? metin : null, inceleyen_id: kullanici.id, inceleme_tarihi: new Date() }
    });
    await BildirimService.olustur({
      kullanici_id: belge.tasiyici_profil.kullanici_id,
      tip: karar === 'onaylandi' ? 'belge_onay' : 'belge_red',
      baslik: karar === 'onaylandi' ? 'Belge onaylandı' : 'Belge reddedildi',
      mesaj: karar === 'onaylandi' ? `${etiket} belgeniz onaylandı.` : `${etiket} belgeniz reddedildi: ${metin}`,
      link: '/belgelerim'
    });
    const onay = await onayHesapla(belge.tasiyici_profil.id);
    return { id: belge_id, durum: karar, hesap_onayli: onay.onayli };
  }
}
