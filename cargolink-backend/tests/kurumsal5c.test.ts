import test from 'node:test';
import assert from 'node:assert/strict';
import { ehliyetDurumu, ehliyetSinifiDogrula, epostaGecerliMi, gunDogrula, kisaMetin, modelYiliDogrula } from '../src/utils/kurumsalKurali.js';
import { izinVarMi } from '../src/config/izinler.js';

test('ehliyet sınıfı: geçerli büyük harfe çevrilir, geçersiz reddedilir, boş null olur', () => {
  assert.equal(ehliyetSinifiDogrula(' ce '), 'CE');
  assert.equal(ehliyetSinifiDogrula(''), null);
  assert.throws(() => ehliyetSinifiDogrula('Z'));
});

test('gün: yalnızca gerçek YYYY-AA-GG tarihleri kabul edilir', () => {
  assert.equal(gunDogrula('2027-05-01', 'T')?.toISOString().slice(0, 10), '2027-05-01');
  assert.throws(() => gunDogrula('2027-02-30', 'T'));
  assert.throws(() => gunDogrula('01.05.2027', 'T'));
  assert.equal(gunDogrula(null, 'T'), null);
});

test('model yılı: 1980 ile gelecek yıl arası', () => {
  const simdi = new Date('2026-12-22T00:00:00Z');
  assert.equal(modelYiliDogrula('2020', simdi), 2020);
  assert.equal(modelYiliDogrula(2027, simdi), 2027);
  assert.throws(() => modelYiliDogrula(2030, simdi));
  assert.throws(() => modelYiliDogrula(1950, simdi));
  assert.throws(() => modelYiliDogrula(2020.5, simdi));
});

test('kısa metin: kırpar, sınırı aşanı reddeder, boşu null yapar', () => {
  assert.equal(kisaMetin('  x ', 5, 'N'), 'x');
  assert.equal(kisaMetin('   ', 5, 'N'), null);
  assert.throws(() => kisaMetin('abcdef', 5, 'N'));
});

test('ehliyet durumu: yok / geçerli / yaklaşıyor / dolmuş', () => {
  const simdi = Date.parse('2026-12-22T00:00:00Z');
  assert.equal(ehliyetDurumu(null, simdi), 'yok');
  assert.equal(ehliyetDurumu(new Date('2027-12-22'), simdi), 'gecerli');
  assert.equal(ehliyetDurumu(new Date('2027-01-10'), simdi), 'yaklasiyor');
  assert.equal(ehliyetDurumu(new Date('2026-12-01'), simdi), 'dolmus');
});

test('şirket e-postası biçimi', () => {
  assert.equal(epostaGecerliMi('a@b.co'), true);
  assert.equal(epostaGecerliMi('a@b'), false);
});

test('sürücü izinleri: yönetmek yalnızca sahip/yönetici/operasyon; filo yöneticisi görür; sürücü ve belge sorumlusu göremez', () => {
  for (const r of ['sahip', 'yonetici', 'operasyon'] as const) assert.equal(izinVarMi(r, 'surucu.yonet'), true);
  assert.equal(izinVarMi('filo_yoneticisi', 'surucu.gor'), true);
  assert.equal(izinVarMi('filo_yoneticisi', 'surucu.yonet'), false);
  assert.equal(izinVarMi('surucu', 'surucu.gor'), false);
  assert.equal(izinVarMi('belge_sorumlusu', 'surucu.gor'), false);
});
