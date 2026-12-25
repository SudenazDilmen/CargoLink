import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IZIN_MATRISI, izinVarMi } from '../src/config/izinler.js';
import { kisiKurallari } from '../src/config/belgeKurallari.js';

test('filo yöneticisi: araç, filo ve araç belgesi var; şirket yönetimi, ekip, ödeme, teklif ve genel belge yok', () => {
  for (const i of ['arac.gor', 'arac.yonet', 'arac.belge', 'filo.gor'] as const) assert.equal(izinVarMi('filo_yoneticisi', i), true, i);
  for (const i of ['sirket.yonet', 'uye.yonet', 'odeme.gor', 'teklif.ver', 'belge.gor', 'belge.yukle', 'tasima.yonet'] as const) assert.equal(izinVarMi('filo_yoneticisi', i), false, i);
});

test('araç belgesi izni yalnızca sahip, yönetici ve filo yöneticisinde', () => {
  const sahipler = Object.entries(IZIN_MATRISI).filter(([, v]) => v.includes('arac.belge')).map(([k]) => k).sort();
  assert.deepEqual(sahipler, ['filo_yoneticisi', 'sahip', 'yonetici']);
});

test('filo yöneticisinden kişisel belge istenmez', () => {
  assert.deepEqual(kisiKurallari('filo_yoneticisi'), []);
});
