import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenKarari } from '../src/utils/tokenKurali.js';
import { isverenTelefonuGorunurMu } from '../src/utils/gorunurluk.js';
import { kayitSemasi, girisSemasi } from '../src/validators/authSemalari.js';

test('token: aktif ve sürümü eşleşen kullanıcı geçerli', () => {
  assert.equal(tokenKarari({ tv: 2 }, { aktif: true, token_surumu: 2 }).gecerli, true);
});

test('token: silinmiş kullanıcı 401', () => {
  const k = tokenKarari({ tv: 0 }, null);
  assert.equal(k.gecerli, false);
  if (!k.gecerli) assert.equal(k.durum, 401);
});

test('token: pasif hesap 403', () => {
  const k = tokenKarari({ tv: 0 }, { aktif: false, token_surumu: 0 });
  assert.equal(k.gecerli, false);
  if (!k.gecerli) assert.equal(k.durum, 403);
});

test('token: oturum iptali (sürüm artışı) eski token\'ı geçersiz kılar', () => {
  const k = tokenKarari({ tv: 0 }, { aktif: true, token_surumu: 1 });
  assert.equal(k.gecerli, false);
  if (!k.gecerli) assert.equal(k.durum, 401);
});

test('token: tv olmayan eski token sürüm 0 sayılır', () => {
  assert.equal(tokenKarari({}, { aktif: true, token_surumu: 0 }).gecerli, true);
  assert.equal(tokenKarari({}, { aktif: true, token_surumu: 1 }).gecerli, false);
});

test('telefon: anonim ve ilgisiz kullanıcı göremez', () => {
  assert.equal(isverenTelefonuGorunurMu({ isveren_id: 'a', tasimaErisimiVar: false }), false);
  assert.equal(isverenTelefonuGorunurMu({ izleyen_id: 'b', izleyen_rol: 'tasiyici', isveren_id: 'a', tasimaErisimiVar: false }), false);
});

test('telefon: sahip, admin ve taşıma erişimi olan görür', () => {
  assert.equal(isverenTelefonuGorunurMu({ izleyen_id: 'a', izleyen_rol: 'isveren', isveren_id: 'a', tasimaErisimiVar: false }), true);
  assert.equal(isverenTelefonuGorunurMu({ izleyen_id: 'x', izleyen_rol: 'admin', isveren_id: 'a', tasimaErisimiVar: false }), true);
  assert.equal(isverenTelefonuGorunurMu({ izleyen_id: 'c', izleyen_rol: 'tasiyici', isveren_id: 'a', tasimaErisimiVar: true }), true);
});

const gecerliKayit = { ad: 'Ayşe', soyad: 'Demir', email: ' Ayse@Ornek.com ', sifre: 'altiKrk', telefon: '05001112233', rol: 'tasiyici', sirket: { unvan: 'X' } };

test('kayıt şeması: geçerli gövdeyi kabul eder, e-postayı normalize eder, ek alanları korur', () => {
  const s = kayitSemasi.safeParse(gecerliKayit);
  assert.equal(s.success, true);
  if (s.success) {
    assert.equal(s.data.email, 'ayse@ornek.com');
    assert.deepEqual((s.data as any).sirket, { unvan: 'X' });
  }
});

test('kayıt şeması: admin rolünü, kısa şifreyi ve bozuk e-postayı reddeder', () => {
  assert.equal(kayitSemasi.safeParse({ ...gecerliKayit, rol: 'admin' }).success, false);
  assert.equal(kayitSemasi.safeParse({ ...gecerliKayit, sifre: '123' }).success, false);
  assert.equal(kayitSemasi.safeParse({ ...gecerliKayit, email: 'abc' }).success, false);
  assert.equal(kayitSemasi.safeParse({ ...gecerliKayit, ad: '   ' }).success, false);
});

test('giriş şeması: e-posta ve şifre zorunlu', () => {
  assert.equal(girisSemasi.safeParse({ email: 'a@b.co', sifre: 'x' }).success, true);
  assert.equal(girisSemasi.safeParse({ email: 'a@b.co' }).success, false);
  assert.equal(girisSemasi.safeParse({ sifre: 'x' }).success, false);
});
