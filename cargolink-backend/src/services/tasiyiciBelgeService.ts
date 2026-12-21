import path from 'path';
import { depo } from '../depo/depo.js';
import { randomUUID, createHash } from 'crypto';
import type { BelgeDurumu } from '@prisma/client';
import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { analizEt } from './belgeAnaliz.js';
import { sirketKurallari, aracKurallari, kisiKurallari, kuralBul, BelgeKurali } from '../config/belgeKurallari.js';
import { izinVarMi } from '../config/izinler.js';
import { SirketService } from './sirketService.js';
import { yeniSurumAc, yerineGecir } from './belgeSurum.js';
import { kapsamAdi } from '../utils/belgeSahip.js';
import { MAX_BOYUT, dosyaTuruBul, gecerlilikDurumu } from './belgeService.js';

interface Kullanici { id: string; rol: string }

// Kişisel (sürücü) belgeler her zaman belgeyi yükleyen kişiye (kullanici_id) aittir; şirket/araç belgeleri şirkete.
async function profilBul(kullanici_id: string) {
  const sec = { kullanici: { select: { ad: true, soyad: true } } };
  // Birden fazla şirkette çalışan kişi: belge her zaman AKTİF şirketin profiline bağlanır. Şirkette sahip değilse
  // (çalışan) şirket sahibinin profili "vekil" olarak kullanılır — kendi taşıyıcı profili olsa bile başka şirketin profiline karışmaz.
  const u = await SirketService.uyelikBul(kullanici_id);
  if (u && u.sirket_rolu !== 'sahip') {
    const sahip = await db.sirketUyesi.findFirst({ where: { sirket_id: u.sirket_id, rol: 'sahip', aktif: true } });
    const sahipProfil = sahip ? await db.tasiyiciProfil.findUnique({ where: { kullanici_id: sahip.kullanici_id }, include: sec }) : null;
    if (sahipProfil) return { ...sahipProfil, vekil: true };
  }
  const profil = await db.tasiyiciProfil.findUnique({ where: { kullanici_id }, include: sec });
  if (profil) return { ...profil, vekil: false };
  throw new HttpError(404, 'Taşıyıcı profili bulunamadı.');
}

type BelgeSatiri = { belge_turu: string; durum: BelgeDurumu; yerine_gecen_id?: string | null; gecerlilik_tarihi: Date | null; yuklenme_tarihi: Date; arac_id: string | null; kullanici_id?: string | null };

// Bir tür için "geçerli" sayılan belge: onaylı ve süresi dolmamış en az bir kayıt.
// aracId verilirse yalnızca o aracın belgeleri dikkate alınır (araç belgeleri araç başınadır).
export function turGecerliMi(belgeler: BelgeSatiri[], tur: string, aracId?: string) {
  return belgeler.some(b => b.belge_turu === tur && (aracId === undefined || b.arac_id === aracId)
    && b.durum === 'onaylandi' && !b.yerine_gecen_id && gecerlilikDurumu(b.gecerlilik_tarihi) !== 'dolmus');
}

// Taşıyıcı onayı: (şirket + sürücü belgeleri tamam) VE (en az bir aracın ruhsat/sigorta/muayenesi onaylı).
// Araç ve şirket bayrakları da güncellenir.
export async function onayHesapla(profil_id: string) {
  const profil = await db.tasiyiciProfil.findUnique({ where: { id: profil_id }, select: { onaylandi: true, kullanici_id: true } });
  const uyelik = profil ? await SirketService.uyelikBul(profil.kullanici_id) : null;
  const kurumsal = uyelik?.sirket_tur === 'kurumsal';

  const belgeler = await db.belge.findMany({ where: { tasiyici_profil_id: profil_id } });

  // Kişisel belgeler yalnızca hesap sahibinin kendi yüklediğidir (çalışanların belgeleri hesap onayını etkilemez)
  const sahipBelgeleri = belgeler.filter(b => kuralBul(b.belge_turu)?.kapsam !== 'profil' || b.kullanici_id === profil?.kullanici_id);
  const kisiselGerekli = [...kisiKurallari('sahip'), ...(kurumsal ? sirketKurallari() : [])].filter(k => k.zorunlu);
  const eksikler = kisiselGerekli.filter(k => !turGecerliMi(sahipBelgeleri, k.tur)).map(k => k.etiket);

  if (uyelik) {
    const araclar = await db.arac.findMany({ where: { sirket_id: uyelik.sirket_id, aktif: true } });
    let onayliArac = 0;
    for (const a of araclar) {
      const tamam = aracKurallari().filter(k => k.zorunlu).every(k => turGecerliMi(belgeler, k.tur, a.id));
      if (tamam) onayliArac++;
      if (a.onaylandi !== tamam) await db.arac.update({ where: { id: a.id }, data: { onaylandi: tamam } });
    }
    if (onayliArac === 0) eksikler.push('En az bir aracın ruhsat, trafik sigortası ve muayene belgeleri');
  }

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

// Bir kişinin (sürücü ya da sahip) kişisel zorunlu belgeleri tamam mı?
export async function kisiOnayHesapla(kullanici_id: string) {
  const u = await SirketService.uyelikBul(kullanici_id);
  const gerekli = kisiKurallari(u?.sirket_rolu ?? null).filter(k => k.zorunlu);
  const belgeler = await db.belge.findMany({ where: { kullanici_id } });
  const eksikler = gerekli.filter(k => !turGecerliMi(belgeler, k.tur)).map(k => k.etiket);
  return { onayli: eksikler.length === 0, eksikler };
}

function kalemlerOlustur(kurallar: BelgeKurali[], belgeler: any[], aracId?: string) {
  return kurallar.map(k => {
    const buTur = belgeler.filter(b => b.belge_turu === k.tur && (aracId === undefined || b.arac_id === aracId));
    const son = buTur[0] ?? null;
    let durum: 'eksik' | 'yuklenmedi' | 'beklemede' | 'onaylandi' | 'reddedildi' | 'suresi_dolmus';
    if (turGecerliMi(belgeler, k.tur, aracId)) durum = 'onaylandi';
    else if (!son) durum = k.zorunlu ? 'eksik' : 'yuklenmedi';
    else if (son.durum === 'beklemede') durum = 'beklemede';
    else if (son.durum === 'reddedildi') durum = 'reddedildi';
    else durum = 'suresi_dolmus';
    return {
      tur: k.tur, kapsam: k.kapsam, etiket: k.etiket, zorunlu: k.zorunlu, gecerlilik_gerekli: k.gecerlilik_gerekli, durum,
      belgeler: buTur.map(b => ({
        id: b.id, surum_no: b.surum_no, dosya_adi: b.dosya_adi, mime: b.mime, boyut: b.boyut, durum: b.durum,
        red_aciklamasi: b.red_aciklamasi, gecerlilik_tarihi: b.gecerlilik_tarihi,
        gecerlilik_durumu: gecerlilikDurumu(b.gecerlilik_tarihi), on_kontrol: b.on_kontrol, yuklenme_tarihi: b.yuklenme_tarihi
      }))
    };
  });
}

export class TasiyiciBelgeService {

  // Teklif vermeden önce çağrılır
  // Teklif şirket adına verilir: onay, AKTİF şirketin (sahip profili üzerinden) belge durumuna bakar. Çalışanın kendi
  // taşıyıcı profili olsa bile başka şirketin onayı bu şirket adına teklif vermeye yetmez.
  static async onayiDogrula(kullanici_id: string) {
    const profil = await profilBul(kullanici_id).catch(() => null);
    if (!profil) throw new HttpError(403, 'Şirketinizin taşıyıcı profili bulunamadı; teklif verilemez.');
    const { onayli, eksikler } = await onayHesapla(profil.id);
    if (!onayli) {
      throw new HttpError(403, `Teklif verebilmek için hesabınızın onaylanması gerekir. Eksik/onaysız belgeler: ${eksikler.join(', ')}. "Belgelerim" sayfasından yükleyin.`);
    }
  }

  static async liste(kullanici: Kullanici) {
    const profil = await profilBul(kullanici.id);
    const uyelik = await SirketService.uyelikBul(kullanici.id);
    const rol = uyelik?.sirket_rolu ?? null;
    const belgeler = await db.belge.findMany({ where: { tasiyici_profil_id: profil.id }, orderBy: { yuklenme_tarihi: 'desc' } });

    // Süre uyarıları artık zamanlanmış kontrol tarafından gönderilir (belgeSureService); sayfa açılışına bağlı değildir.

    // Sürücü kendi kişisel durumunu görür; diğer roller şirketin durumunu
    const { onayli, eksikler } = rol === 'surucu' ? await kisiOnayHesapla(kullanici.id) : await onayHesapla(profil.id);

    const kurumsal = uyelik?.sirket_tur === 'kurumsal';
    const sirketGorur = !uyelik || izinVarMi(rol, 'belge.gor');
    const aracGorur = sirketGorur || izinVarMi(rol, 'arac.belge');   // filo yöneticisi yalnızca araç belgelerini görür
    const kisiBelgeleri = belgeler.filter(b => b.kullanici_id === kullanici.id);
    const liste = [
      ...(kurumsal && sirketGorur ? kalemlerOlustur(sirketKurallari(), belgeler) : []),
      ...kalemlerOlustur(kisiKurallari(rol), kisiBelgeleri)
    ];

    const araclar = uyelik && aracGorur
      ? await db.arac.findMany({ where: { sirket_id: uyelik.sirket_id, aktif: true }, orderBy: { olusturma_tarihi: 'asc' } })
      : [];
    const aracListesi = araclar.map(a => ({
      arac_id: a.id, plaka: a.plaka, arac_turu: a.arac_turu, onaylandi: a.onaylandi,
      liste: kalemlerOlustur(aracKurallari(), belgeler, a.id)
    }));

    // Şirketin sürücüleri ve belge durumları (yalnızca belge görmeye yetkili roller)
    let suruculer: any[] = [];
    if (uyelik && kurumsal && sirketGorur) {
      const uyeler = await db.sirketUyesi.findMany({
        where: { sirket_id: uyelik.sirket_id, rol: 'surucu', aktif: true },
        include: { kullanici: { select: { id: true, ad: true, soyad: true } } }, orderBy: { olusturma_tarihi: 'asc' }
      });
      suruculer = await Promise.all(uyeler.map(async (u) => {
        const onay = await kisiOnayHesapla(u.kullanici_id);
        const buBelgeler = belgeler.filter(b => b.kullanici_id === u.kullanici_id);
        return { kullanici_id: u.kullanici_id, ad: `${u.kullanici.ad} ${u.kullanici.soyad}`, onayli: onay.onayli, eksikler: onay.eksikler, liste: kalemlerOlustur(kisiKurallari('surucu'), buBelgeler) };
      }));
    }

    return { rol, onayli, eksikler, plaka: profil.plaka, kurumsal, sirket_unvan: uyelik?.unvan ?? null, liste, araclar: aracListesi, suruculer };
  }

  static async yukle(kullanici: Kullanici, girdi: {
    belge_turu?: string; arac_id?: string | null; dosya_adi?: string; icerik_base64?: string; gecerlilik_tarihi?: string | null; ocr_metin?: string | null;
  }) {
    const profil = await profilBul(kullanici.id);
    const uyelik = await SirketService.uyelikBul(kullanici.id);
    const rol = uyelik?.sirket_rolu ?? null;
    const kural = kuralBul(String(girdi.belge_turu));
    const turGecerli = kural && (kural.kapsam === 'profil' || kural.kapsam === 'arac' || (kural.kapsam === 'sirket' && uyelik?.sirket_tur === 'kurumsal'));
    if (!kural || !turGecerli) throw new HttpError(400, 'Geçersiz belge türü.');
    if (kural.kapsam === 'profil') {
      // Kişisel belgeyi herkes yalnızca kendisi için ve yalnızca rolünün gerektirdiği türde yükler
      if (!kisiKurallari(rol).some(k => k.tur === kural.tur)) throw new HttpError(403, 'Bu belge türü rolünüz için gerekli değil.');
    } else if (uyelik && !(izinVarMi(rol, 'belge.yukle') || (kural.kapsam === 'arac' && izinVarMi(rol, 'arac.belge')))) {
      // Araç belgelerini belge yetkilisi ya da filo yöneticisi yükler; şirket belgelerini yalnızca belge yetkilisi
      throw new HttpError(403, 'Belge yükleme yetkiniz yok.');
    }
    const yukleyen = await db.kullanici.findUnique({ where: { id: kullanici.id }, select: { ad: true, soyad: true } });
    if (!yukleyen) throw new HttpError(404, 'Kullanıcı bulunamadı.');

    // Araç belgesi: araç şirkete ait ve aktif olmalı
    let arac: { id: string; plaka: string } | null = null;
    if (kural.kapsam === 'arac') {
      if (!girdi.arac_id) throw new HttpError(400, 'Bu belge için araç seçilmelidir.');
      if (!uyelik) throw new HttpError(403, 'Şirket üyeliği bulunamadı.');
      const a = await db.arac.findUnique({ where: { id: String(girdi.arac_id) } });
      if (!a || a.sirket_id !== uyelik.sirket_id || !a.aktif) throw new HttpError(404, 'Araç bulunamadı.');
      arac = { id: a.id, plaka: a.plaka };
    }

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

    // Güvenilirlik: aynı dosya başka bir taşıyıcı hesabına da yüklenmiş mi? (belge paylaşımı/kopyalama işareti)
    let baskasi = await db.belge.count({ where: { dosya_hash: hash, tasiyici_profil_id: { not: profil.id } } });
    if (kural.kapsam === 'profil') {
      // Aynı şirketteki başka bir kişinin kişisel belgesi olarak da yüklenmiş mi?
      baskasi += await db.belge.count({ where: { dosya_hash: hash, tasiyici_profil_id: profil.id, kullanici_id: { not: null }, NOT: { kullanici_id: kullanici.id } } });
    }
    const kendiBaska = await db.belge.count({ where: { dosya_hash: hash, tasiyici_profil_id: profil.id, belge_turu: { not: kural.tur }, ...(kural.kapsam === 'profil' ? { kullanici_id: kullanici.id } : {}) } });
    const risk: string[] = [];
    if (baskasi > 0) risk.push('Bu dosya başka bir taşıyıcı hesabına da yüklenmiş. Belge kopyalanmış olabilir, dikkatle inceleyin.');
    if (kendiBaska > 0) risk.push('Aynı dosya bu hesapta farklı bir belge türü olarak da yüklenmiş.');

    const adTemiz = path.basename(String(girdi.dosya_adi || 'belge')).replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 120) || 'belge';
    const depoAdi = `${randomUUID()}.${tur.uzanti}`;
    await (await depo()).yaz(depoAdi, tampon, tur.mime);

    const onKontrol = {
      ...analizEt(girdi.ocr_metin, {
        beklenen_tur: kural.tur, plaka: arac?.plaka ?? profil.plaka,
        ad_soyad: kural.kapsam === 'profil' ? `${yukleyen.ad} ${yukleyen.soyad}` : `${profil.kullanici.ad} ${profil.kullanici.soyad}`,
        girilen_gecerlilik: girdi.gecerlilik_tarihi ?? null
      }),
      risk_uyarilari: risk
    };

    const kapsam = kapsamAdi(kural.kapsam);
    const sahip = { kapsam, arac_id: arac?.id ?? null, kullanici_id: kural.kapsam === 'profil' ? kullanici.id : null, sirket_id: uyelik?.sirket_id ?? null };
    const belge = await db.$transaction(async (tx) => tx.belge.create({
      data: {
        kapsam, surum_no: await yeniSurumAc(sahip, kural.tur, tx), guncel_surum: true, yukleyen_id: kullanici.id,
        tasiyici_profil_id: profil.id, sirket_id: uyelik?.sirket_id ?? null, arac_id: arac?.id ?? null, kullanici_id: kural.kapsam === 'profil' ? kullanici.id : null, belge_turu: kural.tur,
        dosya_adi: adTemiz, dosya_yolu: depoAdi, mime: tur.mime, boyut: tampon.length, dosya_hash: hash,
        gecerlilik_tarihi: gecerlilik, on_kontrol: onKontrol as any
      }
    }));

    const adminler = await db.kullanici.findMany({ where: { rol: 'admin', aktif: true }, select: { id: true } });
    for (const a of adminler) {
      await BildirimService.olustur({
        kullanici_id: a.id, tip: 'belge_inceleme', baslik: 'İncelenecek taşıyıcı belgesi',
        mesaj: `${yukleyen.ad} ${yukleyen.soyad} ${kural.etiket}${arac ? ` (${arac.plaka})` : ''} yükledi.${risk.length ? ' ⚠ Risk işareti var.' : ''}`, link: '/admin/belgeler'
      });
    }
    return { id: belge.id, durum: belge.durum, on_kontrol: onKontrol };
  }

  static async dosyaGetir(belge_id: string, kullanici: Kullanici) {
    const belge = await db.belge.findUnique({ where: { id: belge_id }, include: { tasiyici_profil: { select: { kullanici_id: true } } } });
    if (!belge || belge.kapsam === 'ilan') throw new HttpError(404, 'Belge bulunamadı.');
    if (kullanici.rol !== 'admin' && belge.tasiyici_profil?.kullanici_id !== kullanici.id && belge.kullanici_id !== kullanici.id) {
      // Şirketin belge görmeye yetkili üyeleri (sahip, yönetici, belge sorumlusu) şirketin tüm belgelerini görebilir
      const u = await SirketService.uyelikBul(kullanici.id);
      const ayniSirket = !!u && !!belge.sirket_id && u.sirket_id === belge.sirket_id;
      const izinli = ayniSirket && (izinVarMi(u!.sirket_rolu, 'belge.gor') || (belge.kapsam === 'arac' && izinVarMi(u!.sirket_rolu, 'arac.belge')));
      if (!izinli) throw new HttpError(403, 'Bu belgeye erişim yetkiniz yok.');
    }
    return { anahtar: belge.dosya_yolu, mime: belge.mime, ad: belge.dosya_adi };
  }

  // ---- Yönetici ----
  static async adminListe(kullanici: Kullanici, durum?: string) {
    if (kullanici.rol !== 'admin') throw new HttpError(403, 'Yalnızca yönetici.');
    const where = { kapsam: { not: 'ilan' as const }, ...(durum && ['beklemede', 'onaylandi', 'reddedildi'].includes(durum) ? { durum: durum as BelgeDurumu } : {}) };
    const belgeler = await db.belge.findMany({
      where, orderBy: { yuklenme_tarihi: 'desc' }, take: 200,
      include: {
        tasiyici_profil: { select: { plaka: true, kullanici: { select: { ad: true, soyad: true, telefon: true } } } },
        sirket: { select: { unvan: true, tur: true, vergi_no: true } },
        arac: { select: { plaka: true } },
        kisi: { select: { ad: true, soyad: true } }
      }
    });
    return belgeler.map(b => ({
      id: b.id, kapsam: 'profil', ilan: null,
      belge_turu: b.belge_turu, etiket: kuralBul(b.belge_turu)?.etiket ?? b.belge_turu,
      dosya_adi: b.dosya_adi, mime: b.mime, durum: b.durum, red_aciklamasi: b.red_aciklamasi,
      gecerlilik_tarihi: b.gecerlilik_tarihi, gecerlilik_durumu: gecerlilikDurumu(b.gecerlilik_tarihi),
      on_kontrol: b.on_kontrol,
      yukleyen: b.kisi ? `${b.kisi.ad} ${b.kisi.soyad}` : b.tasiyici_profil ? `${b.tasiyici_profil.kullanici.ad} ${b.tasiyici_profil.kullanici.soyad}` : '-', yukleyen_rol: 'tasiyici', surum_no: b.surum_no,
      plaka: b.arac?.plaka ?? b.tasiyici_profil?.plaka ?? null, sirket: b.sirket ?? null, yuklenme_tarihi: b.yuklenme_tarihi
    }));
  }

  static async karar(belge_id: string, kullanici: Kullanici, karar: unknown, aciklama: unknown) {
    if (kullanici.rol !== 'admin') throw new HttpError(403, 'Yalnızca yönetici belge kararı verebilir.');
    if (karar !== 'onaylandi' && karar !== 'reddedildi') throw new HttpError(400, 'Karar "onaylandi" ya da "reddedildi" olmalı.');
    const metin = typeof aciklama === 'string' ? aciklama.trim().slice(0, 1000) : '';
    if (karar === 'reddedildi' && metin.length < 3) throw new HttpError(400, 'Reddetme nedeni yazılmalıdır.');

    const belge = await db.belge.findUnique({ where: { id: belge_id }, include: { tasiyici_profil: { select: { id: true, kullanici_id: true } } } });
    if (!belge || belge.kapsam === 'ilan' || !belge.tasiyici_profil) throw new HttpError(404, 'Belge bulunamadı.');
    if (belge.durum !== 'beklemede') throw new HttpError(400, 'Bu belge için zaten karar verilmiş.');

    const etiket = kuralBul(belge.belge_turu)?.etiket ?? belge.belge_turu;
    await db.$transaction(async (tx) => {
      await tx.belge.update({
        where: { id: belge_id },
        data: { durum: karar, red_aciklamasi: karar === 'reddedildi' ? metin : null, inceleyen_id: kullanici.id, inceleme_tarihi: new Date() }
      });
      if (karar === 'onaylandi') await yerineGecir(tx, belge);
    });
    const hedef = belge.kullanici_id ?? belge.tasiyici_profil.kullanici_id;
    await BildirimService.olustur({
      kullanici_id: hedef,
      tip: karar === 'onaylandi' ? 'belge_onay' : 'belge_red',
      baslik: karar === 'onaylandi' ? 'Belge onaylandı' : 'Belge reddedildi',
      mesaj: karar === 'onaylandi' ? `${etiket} belgeniz onaylandı.` : `${etiket} belgeniz reddedildi: ${metin}`,
      link: '/belgelerim'
    });
    const onay = await onayHesapla(belge.tasiyici_profil.id);
    // Sürücünün kişisel belgeleri tamamlandıysa kendisine haber ver (işe atanabilir)
    if (karar === 'onaylandi' && belge.kullanici_id && belge.kullanici_id !== belge.tasiyici_profil.kullanici_id) {
      const kisi = await kisiOnayHesapla(belge.kullanici_id);
      if (kisi.onayli) {
        await BildirimService.olustur({ kullanici_id: belge.kullanici_id, tip: 'hesap_onay', baslik: 'Belgeleriniz onaylandı', mesaj: 'Zorunlu belgeleriniz doğrulandı. Artık işlere atanabilirsiniz.', link: '/gorevlerim' });
      }
    }
    return { id: belge_id, durum: karar, hesap_onayli: onay.onayli };
  }
}
