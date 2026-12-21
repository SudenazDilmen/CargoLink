import { createHmac, timingSafeEqual } from 'crypto';

// Kısa ömürlü imzalı dosya bağlantısı (yerel depo için). S3 uyumlu depoda sağlayıcının kendi imzalı URL'si kullanılır.
// Saf fonksiyonlar: gizli anahtar parametre olarak verilir, test edilebilir.
export interface BaglantiVerisi { k: string; m: string; a: string; e: number } // anahtar, mime, ad, bitiş (epoch sn)

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');

export function baglantiTokeniOlustur(veri: Omit<BaglantiVerisi, 'e'>, saniye: number, gizli: string, simdi = Date.now()): string {
  const yuk = b64(JSON.stringify({ ...veri, e: Math.floor(simdi / 1000) + saniye }));
  const imza = createHmac('sha256', gizli).update(yuk).digest('base64url');
  return `${yuk}.${imza}`;
}

export function baglantiTokeniDogrula(token: string, gizli: string, simdi = Date.now()): BaglantiVerisi | null {
  const [yuk, imza] = String(token).split('.');
  if (!yuk || !imza) return null;
  const beklenen = createHmac('sha256', gizli).update(yuk).digest('base64url');
  const a = Buffer.from(imza); const b = Buffer.from(beklenen);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const veri = JSON.parse(Buffer.from(yuk, 'base64url').toString('utf8')) as BaglantiVerisi;
    if (typeof veri.k !== 'string' || typeof veri.e !== 'number') return null;
    if (veri.e * 1000 < simdi) return null;
    return veri;
  } catch { return null; }
}
