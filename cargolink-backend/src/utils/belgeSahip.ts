import type { BelgeKapsami } from '@prisma/client';

// Belge kuralındaki kapsam adı (ilan | profil | sirket | arac) → veritabanındaki kapsam (ilan | kisi | sirket | arac)
export function kapsamAdi(kuralKapsami: 'ilan' | 'profil' | 'sirket' | 'arac'): BelgeKapsami {
  return kuralKapsami === 'profil' ? 'kisi' : kuralKapsami;
}

// Bir belgenin sürüm sahibi anahtarı: aynı anahtar + aynı tür = aynı belgenin sürümleri
export function surumSahibi(b: { kapsam: string; ilan_id?: string | null; arac_id?: string | null; kullanici_id?: string | null; sirket_id?: string | null }) {
  const id = b.kapsam === 'ilan' ? b.ilan_id : b.kapsam === 'arac' ? b.arac_id : b.kapsam === 'kisi' ? b.kullanici_id : b.sirket_id;
  return id ?? null;
}
