import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import path from 'path';
import type { DepoSurucusu } from './depo.js';

// S3 uyumlu özel depo: AWS S3, Cloudflare R2, MinIO vb. Kova (bucket) herkese kapalı olmalıdır;
// dosyalara yalnızca backend yetkilendirmesinden sonra üretilen kısa ömürlü imzalı adreslerle erişilir.
function gerekli(ad: string): string {
  const d = process.env[ad];
  if (!d) throw new Error(`${ad} tanımlı değil (DEPO_SURUCU=s3 için gerekli).`);
  return d;
}

export class S3Depo implements DepoSurucusu {
  ad = 's3' as const;
  private istemci: S3Client;
  private kova: string;
  private onEk: string;

  constructor() {
    this.kova = gerekli('S3_BUCKET');
    this.onEk = (process.env.S3_ONEK ?? 'belgeler/').replace(/^\/+/, '');
    this.istemci = new S3Client({
      region: process.env.S3_REGION || 'auto',
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      credentials: { accessKeyId: gerekli('S3_ACCESS_KEY_ID'), secretAccessKey: gerekli('S3_SECRET_ACCESS_KEY') }
    });
  }

  private key(anahtar: string) { return this.onEk + path.basename(anahtar); }

  async yaz(anahtar: string, veri: Buffer, mime: string) {
    await this.istemci.send(new PutObjectCommand({
      Bucket: this.kova, Key: this.key(anahtar), Body: veri, ContentType: mime,
      ServerSideEncryption: process.env.S3_SSE === 'true' ? 'AES256' : undefined
    }));
  }

  async oku(anahtar: string) {
    const r = await this.istemci.send(new GetObjectCommand({ Bucket: this.kova, Key: this.key(anahtar) }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }

  async var(anahtar: string) {
    try { await this.istemci.send(new HeadObjectCommand({ Bucket: this.kova, Key: this.key(anahtar) })); return true; } catch { return false; }
  }

  async imzaliUrl(anahtar: string, saniye: number, dosyaAdi: string, mime: string) {
    return getSignedUrl(this.istemci, new GetObjectCommand({
      Bucket: this.kova, Key: this.key(anahtar),
      ResponseContentType: mime,
      ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(dosyaAdi)}`
    }), { expiresIn: saniye });
  }
}
