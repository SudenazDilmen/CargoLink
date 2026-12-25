import { HttpError } from './httpError.js';

// Türkiye ehliyet sınıfları (sürücü belgesi sınıfı). Ehliyet NUMARASI tutulmaz.
export const EHLIYET_SINIFLARI = ['B', 'C', 'CE', 'C1', 'C1E', 'D', 'DE'] as const;

export function ehliyetSinifiDogrula(v: unknown): string | null {
  if (v === null || v === '') return null;
  const s = String(v).trim().toUpperCase();
  if (!(EHLIYET_SINIFLARI as readonly string[]).includes(s)) throw new HttpError(400, `Ehliyet sınıfı şunlardan biri olmalı: ${EHLIYET_SINIFLARI.join(', ')}.`);
  return s;
}

export function gunDogrula(v: unknown, ad: string): Date | null {
  if (v === null || v === '') return null;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, `${ad} YYYY-AA-GG biçiminde olmalı.`);
  const d = new Date(v + 'T00:00:00.000Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new HttpError(400, `Geçersiz ${ad.toLowerCase()}.`);
  return d;
}

export function modelYiliDogrula(v: unknown, simdi = new Date()): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1980 || n > simdi.getUTCFullYear() + 1) throw new HttpError(400, 'Model yılı geçerli bir yıl olmalı.');
  return n;
}

export function kisaMetin(v: unknown, max: number, ad: string): string | null {
  if (v === null || v === undefined || v === '') return null;   // isteğe bağlı alan gönderilmediyse boş sayılır
  if (typeof v !== 'string') throw new HttpError(400, `${ad} metin olmalı.`);
  const s = v.trim();
  if (s.length > max) throw new HttpError(400, `${ad} en fazla ${max} karakter olabilir.`);
  return s || null;
}

// Cep telefonu: 05XXXXXXXXX biçimine normalize edilir (+90 / 90 / boşluk / tire kabul edilir)
export function telefonDogrula(v: unknown): string {
  const d = String(v ?? '').replace(/[\s()-]/g, '');
  const n = d.startsWith('+90') ? '0' + d.slice(3) : (d.startsWith('90') && d.length === 12 ? '0' + d.slice(2) : d);
  if (!/^0?5\d{9}$/.test(n)) throw new HttpError(400, 'Telefon 05XX XXX XX XX biçiminde olmalı.');
  return n.length === 10 ? '0' + n : n;
}

export function zorunluAd(v: unknown, ad: string): string {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < 2 || s.length > 80) throw new HttpError(400, `${ad} 2 ile 80 karakter arasında olmalı.`);
  return s;
}

export const epostaGecerliMi = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;

export type EhliyetDurumu = 'yok' | 'gecerli' | 'yaklasiyor' | 'dolmus';
export function ehliyetDurumu(son: Date | null, simdi = Date.now()): EhliyetDurumu {
  if (!son) return 'yok';
  const gun = Math.floor((son.getTime() - simdi) / 86400000);
  return gun < 0 ? 'dolmus' : gun <= 30 ? 'yaklasiyor' : 'gecerli';
}
