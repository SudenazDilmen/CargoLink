import { test } from 'node:test';
import assert from 'node:assert/strict';
import { telefonDogrula, zorunluAd, kisaMetin, modelYiliDogrula } from '../src/utils/kurumsalKurali.js';
import { TEKLIF_BELGE_TURLERI, teklifBelgeListesi, ilanKurallari } from '../src/config/belgeKurallari.js';
import { ilanSemasi } from '../src/validators/ilanSemasi.js';
import { IZIN_MATRISI } from '../src/config/izinler.js';

test('telefon: farklı yazımlar tek biçime (05XXXXXXXXX) çevrilir, geçersizler reddedilir', () => {
  for (const g of ['0555 111 22 33', '+90 555 111 22 33', '905551112233', '5551112233', '(0555)111-22-33']) assert.equal(telefonDogrula(g), '05551112233', g);
  for (const g of ['12345', '0455 111 22 33', '', null, '055511122334']) assert.throws(() => telefonDogrula(g), /Telefon/, String(g));
});

test('sürücü adı 2-80 karakter olmalı', () => {
  assert.equal(zorunluAd('  Ali ', 'Ad'), 'Ali');
  assert.throws(() => zorunluAd('A', 'Ad'));
  assert.throws(() => zorunluAd(undefined, 'Ad'));
  assert.throws(() => zorunluAd('x'.repeat(81), 'Ad'));
});

test('teklif belge listesi: dört işe özel belge, etiketleri var; ilan kontrol listesine karışmaz', () => {
  assert.deepEqual([...TEKLIF_BELGE_TURLERI].sort(), ['adr_belgesi', 'cmr', 'nakliyat_sigortasi', 'tasima_sozlesmesi']);
  assert.ok(teklifBelgeListesi().every(x => x.etiket && x.etiket !== x.tur));
  const ilanTurleri = ilanKurallari(true).map(k => k.tur);
  assert.ok(!ilanTurleri.includes('nakliyat_sigortasi') && !ilanTurleri.includes('adr_belgesi'));
});

test('ilan şeması: istenen belgeler yalnızca listeden, tekrarsız; verilmezse boş', () => {
  const temel = { baslik: 'Konya Ankara', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 10, yukleme_tarihi: '2027-01-10', teslim_tarihi: '2027-01-12' };
  assert.deepEqual(ilanSemasi.parse(temel).istenen_belgeler, []);
  assert.deepEqual(ilanSemasi.parse({ ...temel, istenen_belgeler: ['cmr', 'cmr', 'adr_belgesi'] }).istenen_belgeler, ['cmr', 'adr_belgesi']);
  assert.equal(ilanSemasi.safeParse({ ...temel, istenen_belgeler: ['sevk_irsaliyesi'] }).success, false);
  assert.equal(ilanSemasi.safeParse({ ...temel, istenen_belgeler: 'cmr' }).success, false);
});

test('eski sürücü rolü hiçbir yetki taşımaz (sürücülerin giriş hesabı yoktur)', () => {
  assert.deepEqual(IZIN_MATRISI.surucu, []);
});

test('isteğe bağlı alanlar gönderilmediğinde (undefined) hata değil boş sayılır', () => {
  assert.equal(kisaMetin(undefined, 60, 'Marka'), null);
  assert.equal(kisaMetin('  Volvo ', 60, 'Marka'), 'Volvo');
  assert.throws(() => kisaMetin(5, 60, 'Marka'));
  assert.equal(modelYiliDogrula(undefined), null);
  assert.equal(modelYiliDogrula(2021), 2021);
});
