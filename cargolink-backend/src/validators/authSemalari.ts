import { z } from 'zod';

const metin = (ad: string, max = 100) =>
  z.string({ error: `${ad} gerekli.` }).trim().min(1, `${ad} gerekli.`).max(max, `${ad} çok uzun.`);

const email = z.string({ error: 'E-posta gerekli.' }).trim().toLowerCase().email('Geçerli bir e-posta girin.').max(254);
const sifre = z.string({ error: 'Şifre gerekli.' }).min(6, 'Şifre en az 6 karakter olmalı.').max(128, 'Şifre çok uzun.');

// Bilinmeyen alanlar (arac_tipi, sirket, hesap_turu ...) servis katmanında ayrıca doğrulanır; burada geçirilir.
export const kayitSemasi = z.object({
  ad: metin('Ad'),
  soyad: metin('Soyad'),
  email,
  sifre,
  telefon: metin('Telefon', 20),
  rol: z.enum(['isveren', 'tasiyici'], { error: 'Geçersiz rol.' })
}).passthrough();

export const girisSemasi = z.object({ email, sifre: z.string({ error: 'Şifre gerekli.' }).min(1, 'Şifre gerekli.').max(128) });

export function ilkHata(hata: z.ZodError): string {
  return hata.issues[0]?.message || 'Geçersiz istek.';
}
