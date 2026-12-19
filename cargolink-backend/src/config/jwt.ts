// ES modülleri import'ları önce çalıştırır; .env'nin bu dosyadan önce yüklenmesi için burada da yükleniyor.
import 'dotenv/config';

// JWT gizli anahtarı yalnızca ortam değişkeninden okunur (.env içinde JWT_SECRET tanımlı olmalı).
// Varsayılan bir değer koymuyoruz: kod GitHub'da herkese açık olduğundan sabit anahtar tahmin edilebilir.
const anahtar = process.env.JWT_SECRET;

if (!anahtar || anahtar.length < 16) {
  throw new Error('JWT_SECRET tanımlı değil veya çok kısa. .env dosyasına en az 16 karakterlik bir JWT_SECRET ekleyin.');
}

export const JWT_SECRET: string = anahtar;
