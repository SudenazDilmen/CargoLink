import test from 'node:test';
import assert from 'node:assert/strict';
import { HttpError, hataGonder } from '../src/utils/httpError.js';
import { ilanSemasi } from '../src/validators/ilanSemasi.js';

function sahteYanit() {
  const r: any = { kod: 0, govde: null, status(k: number) { r.kod = k; return r; }, json(g: unknown) { r.govde = g; return r; } };
  return r;
}

test('hataGonder: HttpError mesajı gider; beklenmeyen hata (ör. veritabanı) ayrıntısı sızdırılmaz ve 500 olur', () => {
  const a = sahteYanit(); hataGonder(a, new HttpError(403, 'Yetkiniz yok.'));
  assert.deepEqual([a.kod, a.govde.mesaj], [403, 'Yetkiniz yok.']);
  const orig = console.error; console.error = () => {};
  try {
    const b = sahteYanit(); hataGonder(b, new Error('Invalid `prisma.kullanici.create()` invocation: column "sifre_hash" ...'));
    assert.equal(b.kod, 500);
    assert.ok(!/prisma|sifre_hash|column/i.test(b.govde.mesaj), b.govde.mesaj);
  } finally { console.error = orig; }
});

const gecerliIlan = { baslik: 'Konya Ankara', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: '12.5', yukleme_tarihi: '2027-01-10', teslim_tarihi: '2027-01-12' };

test('ilan şeması: geçerli gövdeyi kabul eder, sayıları çevirir, bilinmeyen alanları atar', () => {
  const s = ilanSemasi.safeParse({ ...gecerliIlan, isveren_id: 'baskasi', durum: 'tamamlandi', beklenen_fiyat: '' });
  assert.equal(s.success, true);
  if (s.success) {
    assert.equal(s.data.tonaj, 12.5);
    assert.equal(s.data.beklenen_fiyat, undefined);
    assert.equal((s.data as any).isveren_id, undefined);
    assert.equal((s.data as any).durum, undefined);
  }
});

test('ilan şeması: bozuk tarih, ters tarih, negatif/devasa tonaj, kısa başlık reddedilir', () => {
  const kotu = (d: object) => ilanSemasi.safeParse({ ...gecerliIlan, ...d }).success;
  assert.equal(kotu({ yukleme_tarihi: 'yarin' }), false);
  assert.equal(kotu({ teslim_tarihi: '2027-01-09' }), false);
  assert.equal(kotu({ tonaj: -3 }), false);
  assert.equal(kotu({ tonaj: 0 }), false);
  assert.equal(kotu({ tonaj: 5000 }), false);
  assert.equal(kotu({ tonaj: 'abc' }), false);
  assert.equal(kotu({ baslik: 'a' }), false);
  assert.equal(kotu({ beklenen_fiyat: -1 }), false);
  assert.equal(kotu({ aciklama: 'x'.repeat(5001) }), false);
});
