// Atama geçmişi kuralı: bir taşımanın "güncel ataması" araçtır. Değişiklik yeni satır açar,
// eskisi kapanır; böylece "seferin ortasında sürücü değişti" gibi bilgiler kaybolmaz. Saf fonksiyon, test edilebilir.
export interface AtamaDurumu { arac_id: string | null }
export interface AtamaDegisikligi { arac_id?: string | null }

export function atamaDegisimi(mevcut: AtamaDurumu | null, degisiklik: AtamaDegisikligi) {
  const once: AtamaDurumu = mevcut ?? { arac_id: null };
  const sonra: AtamaDurumu = {
    arac_id: degisiklik.arac_id !== undefined ? degisiklik.arac_id : once.arac_id
  };
  const degisti = once.arac_id !== sonra.arac_id;
  // Boş atama (araç yok) yeni satır açmaz; yalnızca eski satır kapanır
  const yeniSatirGerekli = degisti && sonra.arac_id !== null;
  return { degisti, sonra, yeniSatirGerekli };
}

// Konum izi seyreltme: aynı taşımaya çok sık gelen konumlar tabloyu şişirmesin
export function konumKaydiGerekliMi(sonZaman: Date | null, simdi: Date, minSaniye = 10): boolean {
  if (!sonZaman) return true;
  return (simdi.getTime() - sonZaman.getTime()) / 1000 >= minSaniye;
}
