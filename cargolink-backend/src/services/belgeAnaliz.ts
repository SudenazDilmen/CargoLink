import { BELGE_KURALLARI, kuralBul } from '../config/belgeKurallari.js';

// OCR metni üzerinde kural tabanlı ön kontrol. Hukuki geçerlilik kararı DEĞİLDİR;
// nihai karar yetkili kullanıcıdadır.

export interface AnalizBaglam {
  beklenen_tur: string;
  plaka?: string | null;
  cikis_sehri?: string;
  varis_sehri?: string;
  ad_soyad?: string | null;           // taşıyıcı profil belgelerinde kimlik eşleşmesi
  girilen_gecerlilik?: string | null; // kullanıcının girdiği son geçerlilik tarihi (YYYY-AA-GG)
  simdi?: Date;
}

export interface OnKontrol {
  ocr_yapildi: boolean;
  tahmin_edilen_tur: string | null;
  tahmin_edilen_etiket: string | null;
  tur_uyumlu: boolean | null;
  belge_no: string | null;
  tarihler: string[];            // YYYY-MM-DD
  onerilen_gecerlilik: string | null;
  ilana_ait_ipuclari: string[];
  uyarilar: string[];
  not: string;
}

const NOT = 'Bu sonuç otomatik ön kontroldür, hukuki onay değildir. Nihai karar yetkili kullanıcıdadır.';

export function asciiYap(metin: string): string {
  return metin
    .replace(/İ/g, 'i').replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u');
}

function kelimeVar(metin: string, kelime: string): boolean {
  const k = kelime.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${k}([^a-z0-9]|$)`).test(metin);
}

export function tarihleriBul(metin: string): string[] {
  const sonuc = new Set<string>();
  const re = /(\d{1,2})[./-](\d{1,2})[./-](\d{4})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(metin)) !== null) {
    const g = Number(m[1]), a = Number(m[2]), y = Number(m[3]);
    if (y < 1990 || y > 2100 || a < 1 || a > 12 || g < 1 || g > 31) continue;
    const d = new Date(Date.UTC(y, a - 1, g));
    if (d.getUTCMonth() !== a - 1) continue; // 31.02 gibi
    sonuc.add(d.toISOString().slice(0, 10));
  }
  return [...sonuc].sort();
}

export function belgeNoBul(metin: string): string | null {
  const m = metin.match(/(?:belge|seri|evrak|police|ruhsat|beyanname|irsaliye|fatura|cmr|karne)?\s*(?:no|numarasi|numara)\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/]{3,24})/i);
  return m ? m[1].toUpperCase() : null;
}

export function analizEt(ocrMetin: string | null | undefined, baglam: AnalizBaglam): OnKontrol {
  const simdi = baglam.simdi ?? new Date();
  const bos: OnKontrol = {
    ocr_yapildi: false, tahmin_edilen_tur: null, tahmin_edilen_etiket: null, tur_uyumlu: null,
    belge_no: null, tarihler: [], onerilen_gecerlilik: null, ilana_ait_ipuclari: [], uyarilar: [], not: NOT
  };
  const metin = (ocrMetin ?? '').slice(0, 20000);
  if (metin.trim().length < 20) {
    bos.uyarilar.push('Belgeden okunabilir metin çıkarılamadı (PDF ya da düşük kaliteli görsel olabilir). Kontrol tamamen elle yapılmalı.');
    return bos;
  }

  const ascii = asciiYap(metin);
  const sonuc: OnKontrol = { ...bos, ocr_yapildi: true };

  // Tür tahmini: en çok anahtar kelime eşleşen tür
  let enIyi: { tur: string; etiket: string; skor: number } | null = null;
  for (const k of BELGE_KURALLARI) {
    const skor = k.anahtar_kelimeler.filter(w => kelimeVar(ascii, w)).length;
    if (skor > 0 && (!enIyi || skor > enIyi.skor)) enIyi = { tur: k.tur, etiket: k.etiket, skor };
  }
  if (enIyi) {
    sonuc.tahmin_edilen_tur = enIyi.tur;
    sonuc.tahmin_edilen_etiket = enIyi.etiket;
    sonuc.tur_uyumlu = enIyi.tur === baglam.beklenen_tur;
    if (!sonuc.tur_uyumlu) {
      sonuc.uyarilar.push(`Seçilen belge türüyle metin uyuşmuyor görünüyor (metin "${enIyi.etiket}" gibi duruyor).`);
    }
  } else {
    sonuc.uyarilar.push('Belge türü metinden tanınamadı.');
  }

  // Tarihler
  sonuc.tarihler = tarihleriBul(metin);
  const kural = kuralBul(baglam.beklenen_tur);
  if (sonuc.tarihler.length === 0) {
    sonuc.uyarilar.push('Metinde tarih bulunamadı.');
  } else {
    const enIleri = sonuc.tarihler[sonuc.tarihler.length - 1];
    if (kural?.gecerlilik_gerekli) {
      sonuc.onerilen_gecerlilik = enIleri;
      if (new Date(enIleri + 'T23:59:59Z') < simdi) {
        sonuc.uyarilar.push(`Metindeki en ileri tarih (${enIleri}) geçmişte; belgenin süresi dolmuş olabilir.`);
      }
    }
  }

  // Belge numarası
  sonuc.belge_no = belgeNoBul(metin);
  if (!sonuc.belge_no) sonuc.uyarilar.push('Belge numarası bulunamadı.');

  // İlana ait ipuçları
  const ipuclari: string[] = [];
  if (baglam.plaka) {
    const p = baglam.plaka.replace(/\s+/g, '').toUpperCase();
    if (metin.toUpperCase().replace(/\s+/g, '').includes(p)) ipuclari.push(`Taşıyıcının plakası (${baglam.plaka}) metinde geçiyor.`);
  }
  for (const sehir of [baglam.cikis_sehri, baglam.varis_sehri]) {
    if (sehir && kelimeVar(ascii, asciiYap(sehir))) ipuclari.push(`"${sehir}" metinde geçiyor.`);
  }
  sonuc.ilana_ait_ipuclari = ipuclari;
  if (ipuclari.length === 0 && ['tasima_sozlesmesi', 'sevk_irsaliyesi', 'cmr', 'teslim_tutanagi'].includes(baglam.beklenen_tur)) {
    sonuc.uyarilar.push('Belgenin bu taşımaya ait olduğunu gösteren bir ipucu (plaka, şehir) bulunamadı.');
  }

  // Girilen geçerlilik tarihi belgedeki tarihlerle örtüşüyor mu?
  if (baglam.girilen_gecerlilik && sonuc.tarihler.length > 0 && !sonuc.tarihler.includes(baglam.girilen_gecerlilik)) {
    sonuc.uyarilar.push(`Girilen son geçerlilik tarihi (${baglam.girilen_gecerlilik}) belgede okunan tarihlerle eşleşmiyor.`);
  }

  // Kimlik / araç eşleşmesi (profil belgeleri)
  if (baglam.ad_soyad && ['surucu_ehliyeti', 'src_belgesi', 'psikoteknik', 'yetki_belgesi'].includes(baglam.beklenen_tur)) {
    const parcalar = asciiYap(baglam.ad_soyad).split(/\s+/).filter(p => p.length > 1);
    const eksikler = parcalar.filter(p => !kelimeVar(ascii, p));
    if (eksikler.length === 0) sonuc.ilana_ait_ipuclari.push('Ad ve soyad belgede geçiyor.');
    else sonuc.uyarilar.push('Hesaptaki ad/soyad belgede bulunamadı; belge başka birine ait olabilir.');
  }
  if (baglam.plaka && ['arac_ruhsati', 'trafik_sigortasi', 'arac_muayene'].includes(baglam.beklenen_tur)) {
    const p = baglam.plaka.replace(/\s+/g, '').toUpperCase();
    if (metin.toUpperCase().replace(/\s+/g, '').includes(p)) sonuc.ilana_ait_ipuclari.push(`Kayıtlı plaka (${baglam.plaka}) belgede geçiyor.`);
    else sonuc.uyarilar.push(`Kayıtlı plaka (${baglam.plaka}) belgede bulunamadı.`);
  }

  return sonuc;
}
