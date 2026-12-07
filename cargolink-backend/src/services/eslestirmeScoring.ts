// Akıllı eşleştirme puanlaması: saf fonksiyonlar (veritabanına dokunmaz, test edilebilir).
//
// Toplam 100 puan:
//   Konum / boş dönüş 25  (aracın yüke yakınlığı; devam eden işi varsa varış şehrinden)
//   Araç türü uyumu  25   (yük türüne uygun araç mı: gıda→frigorifik, kimya→tanker ...)
//   Kapasite uyumu   20   (yük, aracın kapasitesini ne kadar verimli dolduruyor)
//   Ortalama puan    20   (geçmiş işlerden gelen değerlendirmeler)
//   Deneyim          10   (yıl, en fazla 10)
//
// Kapasite yeterliyse (araç ≥ yük) taşıyıcı aday olur; fazla büyük araç yalnızca
// hafifçe geri düşer (verimsizlik), çünkü yük çıkış şehrindeki taşıyıcı genelde daha değerlidir.

import { sehirBul, yolKm, enYakinSehir } from '../utils/sehirler.js';

export const AGIRLIK = { kapasite: 20, arac: 25, puan: 20, deneyim: 10, konum: 25 } as const;

// Konumu bilinmeyen taşıyıcıya verilen puan: yüke ortalama ~450 km uzaklıktaki
// bir taşıyıcının alacağı puana eşittir (25 × (1 − 450/600) ≈ 6). Böylece konumunu
// bildirmek, bildirmemekten her zaman avantajlıdır.
export const KONUM_BILINMIYOR = 6;
const KONUM_UZAK_SINIR_KM = 600;
// Doluluk oranı 0 olan (çok büyük araç) bile kapasite puanının bu kadarını alır
const KAPASITE_TABAN = 0.4;

export type Referans = {
  enlem: number;
  boylam: number;
  sehir: string;
  kaynak: 'devam_eden_is' | 'arac_konumu' | 'son_is';
};

export interface IlanGirdi {
  yuk_turu: string;
  tonaj: number;
  esya_ozelligi?: string | null;
  aciklama?: string | null;
  cikis_sehri: string;
}

export interface ProfilGirdi {
  arac_turu: string;
  kapasite_ton: number;
  ortalama_puan: number;
  deneyim_yili: number;
}

export interface SkorSonucu {
  toplam: number;
  kapasite: number;
  arac: number;
  puan: number;
  deneyim: number;
  konum: number;
  konum_km: number | null;
  bos_donus: boolean;
  sebepler: {
    kapasite: string;
    arac: string;
    puan: string;
    deneyim: string | null;
    konum: string;
  };
}

type Arac = 'Tir' | 'Kamyonet' | 'Kamyon' | 'Frigorifik_Tir' | 'Tenteli_Tir' | 'Tanker' | 'Lowbed';

// Yük türüne göre araç uygunluk puanları (0-25)
const ARAC_UYUM: Record<string, Record<Arac, number>> = {
  gida:       { Frigorifik_Tir: 25, Tenteli_Tir: 18, Kamyon: 14, Tir: 14, Kamyonet: 10, Tanker: 3,  Lowbed: 2 },
  tekstil:    { Tenteli_Tir: 25, Tir: 20, Kamyon: 16, Kamyonet: 12, Frigorifik_Tir: 10, Tanker: 2,  Lowbed: 2 },
  elektronik: { Tenteli_Tir: 23, Tir: 20, Kamyon: 18, Kamyonet: 16, Frigorifik_Tir: 12, Tanker: 2,  Lowbed: 2 },
  makine:     { Lowbed: 25, Tir: 18, Kamyon: 15, Tenteli_Tir: 12, Kamyonet: 4,  Frigorifik_Tir: 3,  Tanker: 2 },
  insaat:     { Kamyon: 25, Lowbed: 22, Tir: 20, Tenteli_Tir: 14, Kamyonet: 6,  Tanker: 4,  Frigorifik_Tir: 2 },
  kimya:      { Tanker: 25, Tenteli_Tir: 15, Tir: 14, Kamyon: 12, Frigorifik_Tir: 8,  Kamyonet: 5,  Lowbed: 2 },
  mobilya:    { Tenteli_Tir: 25, Tir: 20, Kamyon: 18, Kamyonet: 15, Frigorifik_Tir: 8,  Tanker: 1,  Lowbed: 2 },
};
const ARAC_VARSAYILAN: Record<Arac, number> = {
  Tir: 15, Kamyon: 15, Tenteli_Tir: 15, Frigorifik_Tir: 15, Kamyonet: 12, Tanker: 8, Lowbed: 8,
};

const sadelestir = (s: string) =>
  s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');

export const aracAdi = (a: string) => a.replace(/_/g, ' ');

export function aracUyumu(ilan: IlanGirdi, aracTuru: string): { puan: number; sebep: string } {
  const arac = aracTuru as Arac;
  const metin = sadelestir(`${ilan.esya_ozelligi ?? ''} ${ilan.aciklama ?? ''}`);
  const sogukZincir = /soguk|frigo|dondur/.test(metin);

  let puan: number;
  if (sogukZincir) {
    puan = arac === 'Frigorifik_Tir' ? 25 : arac === 'Tenteli_Tir' ? 5 : 3;
  } else {
    const tablo = ARAC_UYUM[sadelestir(ilan.yuk_turu)] ?? ARAC_VARSAYILAN;
    puan = tablo[arac] ?? 5;
  }

  const ad = aracAdi(aracTuru);
  const sebep =
    puan >= 22 ? `${ad} bu yük türü için ideal`
    : puan >= 14 ? `${ad} bu yük türüne uygun`
    : `${ad} bu yük türü için kısmen uygun`;
  return { puan, sebep };
}

export function skorla(ilan: IlanGirdi, profil: ProfilGirdi, referans: Referans | null): SkorSonucu | null {
  // Kapasite yetersizse hiç aday olamaz
  if (profil.kapasite_ton < ilan.tonaj || ilan.tonaj <= 0) return null;

  // 1) Kapasite: yük kapasiteyi ne kadar iyi dolduruyor (tam doluluk = tam puan,
  //    çok büyük araç da taban puanın altına düşmez)
  const doluluk = ilan.tonaj / profil.kapasite_ton;
  const kapasite = AGIRLIK.kapasite * (KAPASITE_TABAN + (1 - KAPASITE_TABAN) * doluluk);
  const kapasiteSebep =
    doluluk >= 0.7
      ? `Kapasite yükle çok uyumlu (${profil.kapasite_ton} ton araç, ${ilan.tonaj} ton yük)`
      : `Kapasite yeterli (${profil.kapasite_ton} ton araç, ${ilan.tonaj} ton yük)`;

  // 2) Araç türü
  const uyum = aracUyumu(ilan, profil.arac_turu);

  // 3) Ortalama puan (puanı olmayan taşıyıcıya orta puan: haksızlık olmasın)
  const puanVar = profil.ortalama_puan > 0;
  const puan = puanVar ? (AGIRLIK.puan * profil.ortalama_puan) / 5 : AGIRLIK.puan / 2;
  const puanSebep = puanVar
    ? `Ortalama puan ${profil.ortalama_puan.toFixed(1)}/5`
    : 'Yeni taşıyıcı (henüz puanı yok)';

  // 4) Deneyim
  const deneyim = (AGIRLIK.deneyim * Math.min(Math.max(profil.deneyim_yili, 0), 10)) / 10;
  const deneyimSebep = profil.deneyim_yili > 0 ? `${profil.deneyim_yili} yıl deneyim` : null;

  // 5) Konum / boş dönüş
  const cikis = sehirBul(ilan.cikis_sehri);
  let konum: number = KONUM_BILINMIYOR;
  let konumKm: number | null = null;
  let bosDonus = false;
  let konumSebep = 'Taşıyıcının konumu bilinmiyor';

  if (referans && cikis) {
    konumKm = yolKm(referans, cikis);
    konum = AGIRLIK.konum * Math.max(0, 1 - konumKm / KONUM_UZAK_SINIR_KM);
    const uzaklik = konumKm === 0 ? 'yük çıkış şehrinde' : `yüke ~${konumKm} km`;
    if (referans.kaynak === 'devam_eden_is') {
      bosDonus = konumKm <= 200;
      konumSebep = bosDonus
        ? `Boş dönüş fırsatı: mevcut işi ${referans.sehir} varışlı, ${uzaklik}`
        : `Mevcut işi ${referans.sehir} varışlı, ${uzaklik}`;
    } else if (referans.kaynak === 'arac_konumu') {
      konumSebep = `Şu an ${referans.sehir} civarında, ${uzaklik}`;
    } else {
      konumSebep = `Son işi ${referans.sehir} varışlıydı, ${uzaklik}`;
    }
  } else if (referans && !cikis) {
    konumSebep = 'Yük çıkış şehri tanınamadı';
  }

  const yuvarla = (n: number) => Math.round(n * 10) / 10;
  return {
    toplam: Math.round(kapasite + uyum.puan + puan + deneyim + konum),
    kapasite: yuvarla(kapasite),
    arac: uyum.puan,
    puan: yuvarla(puan),
    deneyim: yuvarla(deneyim),
    konum: yuvarla(konum),
    konum_km: konumKm,
    bos_donus: bosDonus,
    sebepler: {
      kapasite: kapasiteSebep,
      arac: uyum.sebep,
      puan: puanSebep,
      deneyim: deneyimSebep,
      konum: konumSebep,
    },
  };
}

// Taşıyıcı tarafı: puan ve deneyim taşıyıcının kendisine ait (hep aynı) olduğundan
// ilan uyumu yalnızca kapasite + araç + konum üzerinden, yüzde olarak verilir.
export function ilanUyumYuzdesi(s: SkorSonucu): number {
  const max = AGIRLIK.kapasite + AGIRLIK.arac + AGIRLIK.konum;
  return Math.round(((s.kapasite + s.arac + s.konum) / max) * 100);
}

export { enYakinSehir };
