import type { BelgeTuru, TasimaDurumu } from '@prisma/client';

export type Yukleyen = 'isveren' | 'tasiyici';

export interface BelgeKurali {
  tur: BelgeTuru;
  kapsam: 'profil' | 'ilan' | 'sirket' | 'arac' | 'teklif'; // profil: sürücü/taşıyıcı belgesi (bir kez); sirket: kurumsal şirket belgesi; arac: araç başına; ilan: her taşımaya özel
  etiket: string;
  yukleyen: Yukleyen;
  zorunlu: boolean;                 // zorunlu ise eksikse uyarı üretilir
  sadece_uluslararasi?: boolean;    // yalnızca uluslararası taşımada listelenir
  zorunlu_asama?: TasimaDurumu;     // zorunluluk bu taşıma aşamasından itibaren başlar
  sadece_sahip?: boolean;           // kişisel belge ama yalnızca şirket sahibinden istenir (yetki belgesi, TIR karnesi)
  hesap?: 'kurumsal' | 'bireysel';   // yalnızca bu hesap türünden istenir (belirtilmemişse ikisinden de)
  gecerlilik_gerekli: boolean;      // son geçerlilik tarihi girilmeli mi
  anahtar_kelimeler: string[];      // OCR ön kontrolünde tür tahmini (ASCII, küçük harf)
}

// Taşıma türüne (yurt içi / uluslararası) ve aşamaya göre dinamik belge listesi bu tablodan üretilir.
export const BELGE_KURALLARI: BelgeKurali[] = [
  { tur: 'sevk_irsaliyesi', kapsam: 'ilan', etiket: 'Sevk irsaliyesi', yukleyen: 'isveren', zorunlu: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['irsaliye', 'sevk irsaliyesi'] },
  { tur: 'fatura', kapsam: 'ilan', etiket: 'Fatura', yukleyen: 'isveren', zorunlu: false, gecerlilik_gerekli: false, anahtar_kelimeler: ['fatura', 'e-fatura', 'invoice'] },
  { tur: 'tasima_sozlesmesi', kapsam: 'ilan', etiket: 'Taşıma sözleşmesi', yukleyen: 'isveren', zorunlu: false, gecerlilik_gerekli: false, anahtar_kelimeler: ['sozlesme', 'taraflar', 'taahhut'] },
  { tur: 'teslim_tutanagi', kapsam: 'ilan', etiket: 'Teslim tutanağı', yukleyen: 'tasiyici', zorunlu: true, zorunlu_asama: 'teslimat_noktasinda', gecerlilik_gerekli: false, anahtar_kelimeler: ['teslim tutanagi', 'tutanak', 'teslim alan', 'teslim eden'] },
  { tur: 'arac_ruhsati', kapsam: 'arac', etiket: 'Araç ruhsatı', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['ruhsat', 'tescil', 'sasi no', 'motor no'] },
  { tur: 'surucu_ehliyeti', kapsam: 'profil', hesap: 'bireysel', etiket: 'Sürücü ehliyeti', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: true, anahtar_kelimeler: ['surucu belgesi', 'ehliyet', 'driving licence', 'driving license'] },
  { tur: 'src_belgesi', kapsam: 'profil', hesap: 'bireysel', etiket: 'SRC belgesi', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: true, anahtar_kelimeler: ['src', 'mesleki yeterlilik'] },
  { tur: 'psikoteknik', kapsam: 'profil', hesap: 'bireysel', etiket: 'Psikoteknik belgesi', yukleyen: 'tasiyici', zorunlu: false, gecerlilik_gerekli: true, anahtar_kelimeler: ['psikoteknik'] },
  { tur: 'yetki_belgesi', kapsam: 'profil', sadece_sahip: true, etiket: 'K1 yetki belgesi', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: true, anahtar_kelimeler: ['yetki belgesi', 'k1', 'k2', 'unds', 'u-nds'] },
  { tur: 'ody4_belgesi', kapsam: 'profil', hesap: 'kurumsal', sadece_sahip: true, etiket: 'ODY4 belgesi (uygulanabilir şartlarda)', yukleyen: 'tasiyici', zorunlu: false, gecerlilik_gerekli: false, anahtar_kelimeler: ['ody4', 'ody 4'] },
  { tur: 'tasit_karti', kapsam: 'arac', hesap: 'kurumsal', etiket: 'Taşıt kartı', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['tasit karti', 'tasit tanima'] },
  { tur: 'trafik_sigortasi', kapsam: 'arac', etiket: 'Zorunlu trafik sigortası', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: true, anahtar_kelimeler: ['trafik sigortasi', 'zorunlu mali sorumluluk', 'police'] },
  { tur: 'arac_muayene', kapsam: 'arac', etiket: 'Araç muayene belgesi', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: true, anahtar_kelimeler: ['muayene', 'tuvturk', 'tuv turk'] },
  { tur: 'cmr', kapsam: 'ilan', etiket: 'CMR taşıma senedi', yukleyen: 'tasiyici', zorunlu: true, sadece_uluslararasi: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['cmr', 'tasima senedi', 'consignment note'] },
  { tur: 'gumruk_beyannamesi', kapsam: 'ilan', etiket: 'Gümrük beyannamesi', yukleyen: 'isveren', zorunlu: true, sadece_uluslararasi: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['gumruk', 'beyanname'] },
  { tur: 'tir_karnesi', kapsam: 'profil', hesap: 'bireysel', sadece_sahip: true, etiket: 'TIR karnesi', yukleyen: 'tasiyici', zorunlu: false, gecerlilik_gerekli: true, anahtar_kelimeler: ['tir karnesi', 'carnet tir', 'carnet'] },
  { tur: 'mensei_sahadetnamesi', kapsam: 'ilan', etiket: 'Menşe şahadetnamesi', yukleyen: 'isveren', zorunlu: false, sadece_uluslararasi: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['mensei', 'certificate of origin'] },
  { tur: 'vergi_levhasi', kapsam: 'sirket', etiket: 'Vergi levhası', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['vergi levhasi', 'vergi dairesi', 'vergi kimlik'] },
  { tur: 'ticaret_sicil', kapsam: 'sirket', etiket: 'Ticaret sicil belgesi', yukleyen: 'tasiyici', zorunlu: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['ticaret sicil', 'sicil gazetesi', 'ticaret odasi'] },
  { tur: 'imza_sirkuleri', kapsam: 'sirket', etiket: 'İmza sirküleri', yukleyen: 'tasiyici', zorunlu: false, gecerlilik_gerekli: false, anahtar_kelimeler: ['imza sirkuleri', 'noter'] },
  // Teklif belgeleri: işveren ilan açarken seçer, taşıyıcı teklif verirken yükler
  { tur: 'nakliyat_sigortasi', kapsam: 'teklif', etiket: 'Nakliyat (yük) sigortası poliçesi', yukleyen: 'tasiyici', zorunlu: false, gecerlilik_gerekli: false, anahtar_kelimeler: ['nakliyat', 'emtia', 'police'] },
  { tur: 'adr_belgesi', kapsam: 'teklif', etiket: 'ADR (tehlikeli madde) belgesi', yukleyen: 'tasiyici', zorunlu: false, gecerlilik_gerekli: false, anahtar_kelimeler: ['adr', 'tehlikeli madde'] },
  { tur: 'atr_eur1', kapsam: 'ilan', etiket: 'ATR / EUR.1 dolaşım belgesi', yukleyen: 'isveren', zorunlu: false, sadece_uluslararasi: true, gecerlilik_gerekli: false, anahtar_kelimeler: ['atr', 'eur.1', 'eur1', 'dolasim'] }
];

export function kuralBul(tur: string): BelgeKurali | undefined {
  return BELGE_KURALLARI.find(k => k.tur === tur);
}

// İlana uygulanan belge listesi
export function ilanKurallari(uluslararasi: boolean): BelgeKurali[] {
  return BELGE_KURALLARI.filter(k => k.kapsam === 'ilan' && (uluslararasi || !k.sadece_uluslararasi));
}

// Taşıyıcı profil belgeleri (kayıtta bir kez yüklenir, doğrulanınca profilde kalır)
// Kurumsal şirket belgeleri (vergi levhası, ticaret sicil, ...)
export function sirketKurallari(): BelgeKurali[] {
  return BELGE_KURALLARI.filter(k => k.kapsam === 'sirket');
}

const hesapUygun = (k: BelgeKurali, kurumsal: boolean) => !k.hesap || k.hesap === (kurumsal ? 'kurumsal' : 'bireysel');

// Araç başına istenen belgeler: ruhsat, trafik sigortası, muayene; kurumsal (ticari) araçta ayrıca taşıt kartı
export function aracKurallari(kurumsal = false): BelgeKurali[] {
  return BELGE_KURALLARI.filter(k => k.kapsam === 'arac' && hesapUygun(k, kurumsal));
}

export function profilKurallari(kurumsal = false): BelgeKurali[] {
  return BELGE_KURALLARI.filter(k => k.kapsam === 'profil' && hesapUygun(k, kurumsal));
}

// Kişinin kendisinden istenen belgeler. Kurumsalda sürücü belgesi yoktur: yalnızca şirket sahibinden K1 yetki belgesi
// ve ODY4 (uygulanabilirse) istenir. Bireysel taşıyıcı işi kendi yürüttüğü için ehliyet/SRC belgelerini yükler.
export function kisiKurallari(rol: string | null | undefined, kurumsal = false): BelgeKurali[] {
  if (!rol || rol === 'sahip') return profilKurallari(kurumsal);
  return [];
}

const SIRA: TasimaDurumu[] = ['yukleme_bekleniyor', 'yukleniyor', 'tasima_basladi', 'yolda', 'teslimat_noktasinda', 'teslim_edildi'];

// Belge, mevcut taşıma aşamasında zorunlu mu?
export function simdiZorunluMu(kural: BelgeKurali, asama: TasimaDurumu): boolean {
  if (!kural.zorunlu) return false;
  if (!kural.zorunlu_asama) return true;
  return SIRA.indexOf(asama) >= SIRA.indexOf(kural.zorunlu_asama);
}

// İşverenin ilan açarken taşıyıcıdan isteyebileceği işe özel belgeler (teklif verirken yüklenir)
export const TEKLIF_BELGE_TURLERI = ['cmr', 'nakliyat_sigortasi', 'adr_belgesi', 'tasima_sozlesmesi'] as const;
export type TeklifBelgeTuru = typeof TEKLIF_BELGE_TURLERI[number];
export function teklifBelgeListesi() {
  return TEKLIF_BELGE_TURLERI.map(t => ({ tur: t, etiket: kuralBul(t)!.etiket }));
}
