// Türkiye'nin 81 ili (il merkezi koordinatları) + mesafe hesapları.
// Harici harita servisi kullanmaz: kuş uçuşu mesafe (Haversine) × yol katsayısı.

export interface Sehir {
  ad: string;
  enlem: number;
  boylam: number;
}

export const SEHIRLER: Sehir[] = [
  { ad: 'Adana', enlem: 37.00, boylam: 35.32 },
  { ad: 'Adıyaman', enlem: 37.76, boylam: 38.28 },
  { ad: 'Afyonkarahisar', enlem: 38.76, boylam: 30.54 },
  { ad: 'Ağrı', enlem: 39.72, boylam: 43.05 },
  { ad: 'Amasya', enlem: 40.65, boylam: 35.83 },
  { ad: 'Ankara', enlem: 39.93, boylam: 32.86 },
  { ad: 'Antalya', enlem: 36.90, boylam: 30.70 },
  { ad: 'Artvin', enlem: 41.18, boylam: 41.82 },
  { ad: 'Aydın', enlem: 37.85, boylam: 27.84 },
  { ad: 'Balıkesir', enlem: 39.65, boylam: 27.89 },
  { ad: 'Bilecik', enlem: 40.14, boylam: 29.98 },
  { ad: 'Bingöl', enlem: 38.88, boylam: 40.50 },
  { ad: 'Bitlis', enlem: 38.40, boylam: 42.11 },
  { ad: 'Bolu', enlem: 40.74, boylam: 31.61 },
  { ad: 'Burdur', enlem: 37.72, boylam: 30.29 },
  { ad: 'Bursa', enlem: 40.19, boylam: 29.06 },
  { ad: 'Çanakkale', enlem: 40.15, boylam: 26.41 },
  { ad: 'Çankırı', enlem: 40.60, boylam: 33.62 },
  { ad: 'Çorum', enlem: 40.55, boylam: 34.95 },
  { ad: 'Denizli', enlem: 37.78, boylam: 29.09 },
  { ad: 'Diyarbakır', enlem: 37.91, boylam: 40.24 },
  { ad: 'Edirne', enlem: 41.68, boylam: 26.56 },
  { ad: 'Elazığ', enlem: 38.68, boylam: 39.22 },
  { ad: 'Erzincan', enlem: 39.75, boylam: 39.49 },
  { ad: 'Erzurum', enlem: 39.90, boylam: 41.27 },
  { ad: 'Eskişehir', enlem: 39.78, boylam: 30.52 },
  { ad: 'Gaziantep', enlem: 37.07, boylam: 37.38 },
  { ad: 'Giresun', enlem: 40.91, boylam: 38.39 },
  { ad: 'Gümüşhane', enlem: 40.46, boylam: 39.48 },
  { ad: 'Hakkari', enlem: 37.58, boylam: 43.74 },
  { ad: 'Hatay', enlem: 36.40, boylam: 36.35 },
  { ad: 'Isparta', enlem: 37.76, boylam: 30.55 },
  { ad: 'Mersin', enlem: 36.80, boylam: 34.64 },
  { ad: 'İstanbul', enlem: 41.01, boylam: 28.98 },
  { ad: 'İzmir', enlem: 38.42, boylam: 27.14 },
  { ad: 'Kars', enlem: 40.60, boylam: 43.10 },
  { ad: 'Kastamonu', enlem: 41.38, boylam: 33.78 },
  { ad: 'Kayseri', enlem: 38.72, boylam: 35.49 },
  { ad: 'Kırklareli', enlem: 41.74, boylam: 27.23 },
  { ad: 'Kırşehir', enlem: 39.15, boylam: 34.17 },
  { ad: 'Kocaeli', enlem: 40.77, boylam: 29.92 },
  { ad: 'Konya', enlem: 37.87, boylam: 32.48 },
  { ad: 'Kütahya', enlem: 39.42, boylam: 29.98 },
  { ad: 'Malatya', enlem: 38.35, boylam: 38.31 },
  { ad: 'Manisa', enlem: 38.61, boylam: 27.43 },
  { ad: 'Kahramanmaraş', enlem: 37.58, boylam: 36.94 },
  { ad: 'Mardin', enlem: 37.31, boylam: 40.74 },
  { ad: 'Muğla', enlem: 37.22, boylam: 28.36 },
  { ad: 'Muş', enlem: 38.74, boylam: 41.49 },
  { ad: 'Nevşehir', enlem: 38.62, boylam: 34.71 },
  { ad: 'Niğde', enlem: 37.97, boylam: 34.68 },
  { ad: 'Ordu', enlem: 40.98, boylam: 37.88 },
  { ad: 'Rize', enlem: 41.02, boylam: 40.52 },
  { ad: 'Sakarya', enlem: 40.76, boylam: 30.40 },
  { ad: 'Samsun', enlem: 41.29, boylam: 36.33 },
  { ad: 'Siirt', enlem: 37.93, boylam: 41.94 },
  { ad: 'Sinop', enlem: 42.03, boylam: 35.15 },
  { ad: 'Sivas', enlem: 39.75, boylam: 37.02 },
  { ad: 'Tekirdağ', enlem: 40.98, boylam: 27.51 },
  { ad: 'Tokat', enlem: 40.31, boylam: 36.55 },
  { ad: 'Trabzon', enlem: 41.00, boylam: 39.72 },
  { ad: 'Tunceli', enlem: 39.11, boylam: 39.55 },
  { ad: 'Şanlıurfa', enlem: 37.16, boylam: 38.79 },
  { ad: 'Uşak', enlem: 38.68, boylam: 29.41 },
  { ad: 'Van', enlem: 38.49, boylam: 43.38 },
  { ad: 'Yozgat', enlem: 39.82, boylam: 34.81 },
  { ad: 'Zonguldak', enlem: 41.46, boylam: 31.80 },
  { ad: 'Aksaray', enlem: 38.37, boylam: 34.03 },
  { ad: 'Bayburt', enlem: 40.26, boylam: 40.23 },
  { ad: 'Karaman', enlem: 37.18, boylam: 33.22 },
  { ad: 'Kırıkkale', enlem: 39.85, boylam: 33.52 },
  { ad: 'Batman', enlem: 37.89, boylam: 41.13 },
  { ad: 'Şırnak', enlem: 37.52, boylam: 42.46 },
  { ad: 'Bartın', enlem: 41.64, boylam: 32.34 },
  { ad: 'Ardahan', enlem: 41.11, boylam: 42.70 },
  { ad: 'Iğdır', enlem: 39.92, boylam: 44.04 },
  { ad: 'Yalova', enlem: 40.65, boylam: 29.27 },
  { ad: 'Karabük', enlem: 41.20, boylam: 32.62 },
  { ad: 'Kilis', enlem: 36.72, boylam: 37.12 },
  { ad: 'Osmaniye', enlem: 37.07, boylam: 36.25 },
  { ad: 'Düzce', enlem: 40.84, boylam: 31.16 },
];

// Türkçe karakterleri sadeleştirip karşılaştırma anahtarı üretir:
// "İstanbul (Avrupa)" → "istanbul", "ŞANLIURFA" → "sanliurfa"
export function normalize(girdi: string): string {
  return girdi
    .split(/[\/,(]/)[0]
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z]/g, '');
}

const INDEKS = new Map<string, Sehir>(SEHIRLER.map((s) => [normalize(s.ad), s]));

// Günlük kullanımdaki kısa/alternatif adlar
const TAKMA_ADLAR: Record<string, string> = {
  afyon: 'afyonkarahisar',
  maras: 'kahramanmaras',
  antep: 'gaziantep',
  urfa: 'sanliurfa',
  icel: 'mersin',
  izmit: 'kocaeli',
};

export function sehirBul(ad?: string | null): Sehir | null {
  if (!ad) return null;
  const anahtar = normalize(ad);
  if (!anahtar) return null;
  return INDEKS.get(anahtar) ?? INDEKS.get(TAKMA_ADLAR[anahtar] ?? '') ?? null;
}

type Nokta = { enlem: number; boylam: number };

// Kuş uçuşu mesafe (km)
export function kusUcusuKm(a: Nokta, b: Nokta): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.enlem - a.enlem);
  const dLon = rad(b.boylam - a.boylam);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.enlem)) * Math.cos(rad(b.enlem)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Karayolu kuş uçuşundan ortalama %30 uzundur: yaklaşık yol mesafesi
export const YOL_KATSAYISI = 1.3;
// Ağır vasıta ortalama hızı (mola ve trafik dahil), km/sa
export const ORTALAMA_HIZ = 60;

export function yolKm(a: Nokta, b: Nokta): number {
  return Math.round(kusUcusuKm(a, b) * YOL_KATSAYISI);
}

export function rotaBilgisi(cikis?: string | null, varis?: string | null) {
  const a = sehirBul(cikis);
  const b = sehirBul(varis);
  if (!a || !b) return null;
  const km = a === b ? 0 : yolKm(a, b);
  return {
    cikis: a.ad,
    varis: b.ad,
    mesafe_km: km,
    sure_saat: Math.round((km / ORTALAMA_HIZ) * 10) / 10,
  };
}

export function enYakinSehir(nokta: Nokta): Sehir {
  let enYakin = SEHIRLER[0];
  let enKucuk = Infinity;
  for (const s of SEHIRLER) {
    const d = kusUcusuKm(nokta, s);
    if (d < enKucuk) {
      enKucuk = d;
      enYakin = s;
    }
  }
  return enYakin;
}
