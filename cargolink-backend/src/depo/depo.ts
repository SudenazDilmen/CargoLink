import { promises as fs } from 'fs';
import path from 'path';

// Dosya depolama arayüzü: belge dosyaları PostgreSQL'de değil, özel (private) depoda tutulur;
// veritabanı yalnızca dosya anahtarını ve metaveriyi saklar. Sürücü ortam değişkeniyle seçilir.
export interface DepoSurucusu {
  ad: 'yerel' | 's3';
  yaz(anahtar: string, veri: Buffer, mime: string): Promise<void>;
  oku(anahtar: string): Promise<Buffer>;
  var(anahtar: string): Promise<boolean>;
  // Sağlayıcı kendi kısa ömürlü imzalı adresini üretebiliyorsa (S3 uyumlu); yoksa null
  imzaliUrl(anahtar: string, saniye: number, dosyaAdi: string, mime: string): Promise<string | null>;
}

export const YUKLEME_KLASORU = path.resolve(process.cwd(), 'uploads', 'belgeler');

export class YerelDepo implements DepoSurucusu {
  ad = 'yerel' as const;
  constructor(private klasor: string = YUKLEME_KLASORU) {}
  private yol(anahtar: string) { return path.join(this.klasor, path.basename(anahtar)); }
  async yaz(anahtar: string, veri: Buffer) {
    await fs.mkdir(this.klasor, { recursive: true });
    await fs.writeFile(this.yol(anahtar), veri, { flag: 'wx' });
  }
  async oku(anahtar: string) { return fs.readFile(this.yol(anahtar)); }
  async var(anahtar: string) { try { await fs.access(this.yol(anahtar)); return true; } catch { return false; } }
  async imzaliUrl() { return null; }
}

let surucu: DepoSurucusu | null = null;

export async function depo(): Promise<DepoSurucusu> {
  if (surucu) return surucu;
  const secim = (process.env.DEPO_SURUCU || 'yerel').toLowerCase();
  if (secim === 's3') {
    const { S3Depo } = await import('./s3Depo.js');
    surucu = new S3Depo();
  } else if (secim === 'yerel') {
    surucu = new YerelDepo();
  } else {
    throw new Error(`Bilinmeyen DEPO_SURUCU: ${secim} (yerel veya s3 olmalı)`);
  }
  return surucu;
}
