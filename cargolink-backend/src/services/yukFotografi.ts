import { HttpError } from '../utils/httpError.js';

export function yukFotografi(value: unknown): string | null {
  if (value == null) return null;
  const hata = new HttpError(400, 'En fazla 3 MB boyutunda bir JPEG, PNG veya WebP fotoğrafı seçin.');
  if (typeof value !== 'string' || value.length > 4194304 + 23) throw hata;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(value);
  if (!match) throw hata;
  const [, tur, veri] = match;
  const bytes = Buffer.from(veri, 'base64');
  if (bytes.length > 3 * 1024 * 1024 || bytes.toString('base64') !== veri) throw hata;
  const imza = bytes.subarray(0, 8).toString('hex');
  if (tur === 'jpeg' && imza.startsWith('ffd8ff')) return value;
  if (tur === 'png' && imza === '89504e470d0a1a0a') return value;
  if (tur === 'webp' && bytes.toString('latin1', 0, 4) === 'RIFF' &&
      bytes.toString('latin1', 8, 12) === 'WEBP') return value;
  throw hata;
}
