import { Request, Response } from 'express';
import { depo } from '../depo/depo.js';
import { JWT_SECRET } from '../config/jwt.js';
import { createHash } from 'crypto';
import { baglantiTokeniOlustur } from './imzaliBaglanti.js';
import { HttpError } from './httpError.js';

export const BAGLANTI_OMRU_SN = 60;
export interface DosyaBilgisi { anahtar: string; mime: string; ad: string }

// İmza anahtarı JWT gizli anahtarından türetilir (ayrı bir sır tutmaya gerek yok, ama doğrudan paylaşılmaz)
export const imzaAnahtari = createHash('sha256').update('dosya-imza:' + JWT_SECRET).digest('hex');

export function baslikYaz(res: Response, mime: string, ad: string) {
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(ad)}`);
}

// Yetki kontrolünden geçmiş dosyayı doğrudan yanıt olarak verir
export async function dosyaGonder(res: Response, d: DosyaBilgisi) {
  const s = await depo();
  if (!(await s.var(d.anahtar))) throw new HttpError(404, 'Dosya depoda bulunamadı.');
  baslikYaz(res, d.mime, d.ad);
  res.send(await s.oku(d.anahtar));
}

// Yetki kontrolünden geçmiş dosya için kısa ömürlü imzalı bağlantı üretir
export async function baglantiUret(req: Request, d: DosyaBilgisi) {
  const s = await depo();
  if (!(await s.var(d.anahtar))) throw new HttpError(404, 'Dosya depoda bulunamadı.');
  const dis = await s.imzaliUrl(d.anahtar, BAGLANTI_OMRU_SN, d.ad, d.mime);
  if (dis) return { url: dis, sure_sn: BAGLANTI_OMRU_SN };
  const taban = process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`;
  const token = baglantiTokeniOlustur({ k: d.anahtar, m: d.mime, a: d.ad }, BAGLANTI_OMRU_SN, imzaAnahtari);
  return { url: `${taban}/api/dosya/${token}`, sure_sn: BAGLANTI_OMRU_SN };
}
