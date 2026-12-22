import type { OdemeDurumu, TasimaDurumu } from '@prisma/client';
import { HttpError } from './httpError.js';

// İptal kuralı DURUMA BAĞLIDIR; sabit bir ceza oranı yoktur.
//  - Taşıma henüz başlamadıysa (yükleme bekleniyor): taraflardan biri tek başına iptal eder. Emanetteki ödeme TAMAMEN iade edilir.
//  - Yükleme başladıktan sonra: karşı tarafın onayı gerekir. Emanette ödeme varsa iade tutarı talepte açıkça belirtilir;
//    taşıyıcı tarafı iptal ederse iade her zaman tamdır (iptal eden taraf para tutamaz).
//  - Teslim edildikten sonra iptal yoktur (ödeme akışı işler).
export type IptalYolu = 'dogrudan' | 'onayli' | 'yok';

export function iptalYolu(asama: TasimaDurumu): IptalYolu {
  if (asama === 'teslim_edildi') return 'yok';
  return asama === 'yukleme_bekleniyor' ? 'dogrudan' : 'onayli';
}

const kurus = (n: number) => Math.round(n * 100) / 100;

// Talepteki iade tutarını doğrular. Emanette ödeme yoksa iade tutarı olmaz (null).
export function iadeTutariBelirle(v: { odemeDurumu: OdemeDurumu | null; tutar: number | null; taraf: 'isveren' | 'tasiyici'; girilen: unknown }): number | null {
  if (v.odemeDurumu !== 'emanette' || v.tutar === null) return null;
  if (v.taraf === 'tasiyici') return kurus(v.tutar);   // taşıyıcı iptalinde tam iade
  if (v.girilen === undefined || v.girilen === null || v.girilen === '') throw new HttpError(400, 'Emanette ödeme olduğu için iade tutarını girin (0 ile emanet tutarı arası).');
  const n = Number(v.girilen);
  if (!Number.isFinite(n) || n < 0 || n > v.tutar) throw new HttpError(400, `İade tutarı 0 ile ${v.tutar} arasında olmalıdır.`);
  return kurus(n);
}

// İptal sonucunda emanetin akıbeti
export function odemeSonucu(tutar: number, iade: number | null): { durum: OdemeDurumu; iade_tutari: number; tasiyiciya: number } {
  const i = iade === null ? tutar : kurus(Math.min(Math.max(iade, 0), tutar));
  if (i >= tutar) return { durum: 'iade_edildi', iade_tutari: tutar, tasiyiciya: 0 };
  if (i <= 0) return { durum: 'serbest_birakildi', iade_tutari: 0, tasiyiciya: tutar };
  return { durum: 'kismi_iade', iade_tutari: i, tasiyiciya: kurus(tutar - i) };
}

export function nedenDogrula(v: unknown): string {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < 5) throw new HttpError(400, 'İptal nedenini en az 5 karakterle yazın.');
  if (s.length > 500) throw new HttpError(400, 'İptal nedeni en fazla 500 karakter olabilir.');
  return s;
}
