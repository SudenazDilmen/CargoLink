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

import { hesapKapatmaEngeli } from '../src/utils/hesapKurallari.js';
const temiz = { rol: 'tasiyici', aktifTasimaSayisi: 0, digerAktifUyeSayisi: 0, sonAktifAdminMi: false };

test('hesap kapatma: engel yoksa izin verir', () => {
  assert.equal(hesapKapatmaEngeli(temiz), null);
});
test('hesap kapatma: devam eden taşıma, aktif ekip ve son admin engeller', () => {
  assert.match(hesapKapatmaEngeli({ ...temiz, aktifTasimaSayisi: 1 })!, /taşıma/);
  assert.match(hesapKapatmaEngeli({ ...temiz, digerAktifUyeSayisi: 2 })!, /ekip/);
  assert.match(hesapKapatmaEngeli({ ...temiz, rol: 'admin', sonAktifAdminMi: true })!, /yönetici/);
  assert.equal(hesapKapatmaEngeli({ ...temiz, rol: 'admin', sonAktifAdminMi: false }), null);
});

import { atamaDegisimi, konumKaydiGerekliMi } from '../src/utils/atamaKurali.js';

test('atama: ilk araç ataması yeni satır açar', () => {
  const k = atamaDegisimi(null, { arac_id: 'a1' });
  assert.equal(k.degisti, true); assert.equal(k.yeniSatirGerekli, true);
  assert.deepEqual(k.sonra, { arac_id: 'a1', surucu_id: null });
});
test('atama: sürücü eklemek aracı korur', () => {
  const k = atamaDegisimi({ arac_id: 'a1', surucu_id: null }, { surucu_id: 's1' });
  assert.deepEqual(k.sonra, { arac_id: 'a1', surucu_id: 's1' }); assert.equal(k.yeniSatirGerekli, true);
});
test('atama: aynı değer değişiklik sayılmaz', () => {
  const k = atamaDegisimi({ arac_id: 'a1', surucu_id: 's1' }, { arac_id: 'a1' });
  assert.equal(k.degisti, false); assert.equal(k.yeniSatirGerekli, false);
});
test('atama: her şey kaldırılırsa eski satır kapanır, yenisi açılmaz', () => {
  const k = atamaDegisimi({ arac_id: null, surucu_id: 's1' }, { surucu_id: null });
  assert.equal(k.degisti, true); assert.equal(k.yeniSatirGerekli, false);
});
test('konum izi: 10 saniyeden sık kayıt açılmaz', () => {
  const t = new Date('2026-12-21T10:00:00Z');
  assert.equal(konumKaydiGerekliMi(null, t), true);
  assert.equal(konumKaydiGerekliMi(new Date(t.getTime() - 5000), t), false);
  assert.equal(konumKaydiGerekliMi(new Date(t.getTime() - 10000), t), true);
});

import { baglantiTokeniOlustur, baglantiTokeniDogrula } from '../src/utils/imzaliBaglanti.js';
import { YerelDepo } from '../src/depo/depo.js';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import path from 'path';

test('imzalı bağlantı: geçerli token çözülür, süre dolunca ve kurcalanınca reddedilir', () => {
  const t0 = 1_800_000_000_000;
  const token = baglantiTokeniOlustur({ k: 'a.pdf', m: 'application/pdf', a: 'ruhsat.pdf' }, 60, 'gizli', t0);
  assert.deepEqual(baglantiTokeniDogrula(token, 'gizli', t0 + 30_000)?.k, 'a.pdf');
  assert.equal(baglantiTokeniDogrula(token, 'gizli', t0 + 61_000), null);
  assert.equal(baglantiTokeniDogrula(token, 'baska-gizli', t0), null);
  const [yuk, imza] = token.split('.');
  const bozuk = Buffer.from(JSON.stringify({ k: 'baska.pdf', m: 'x', a: 'x', e: 9_999_999_999 })).toString('base64url');
  assert.equal(baglantiTokeniDogrula(`${bozuk}.${imza}`, 'gizli', t0), null);
  assert.equal(baglantiTokeniDogrula('saçma', 'gizli', t0), null);
  assert.ok(yuk);
});

test('yerel depo: yaz, oku, var; aynı anahtara üzerine yazmaz; klasör dışına çıkamaz', async () => {
  const klasor = await mkdtemp(path.join(tmpdir(), 'depo-'));
  try {
    const d = new YerelDepo(klasor);
    await d.yaz('x.pdf', Buffer.from('merhaba'));
    assert.equal((await d.oku('x.pdf')).toString(), 'merhaba');
    assert.equal(await d.var('x.pdf'), true);
    assert.equal(await d.var('yok.pdf'), false);
    await assert.rejects(() => d.yaz('x.pdf', Buffer.from('ikinci')));
    await d.yaz('../../kacis.txt', Buffer.from('z')); // basename'e indirgenir, klasör dışına yazılmaz
    assert.equal(await d.var('kacis.txt'), true);
    assert.equal(await d.imzaliUrl(), null);
  } finally { await rm(klasor, { recursive: true, force: true }); }
});

import { kapsamAdi, surumSahibi } from '../src/utils/belgeSahip.js';

test('belge kapsamı: kural kapsamı veritabanı kapsamına çevrilir', () => {
  assert.equal(kapsamAdi('profil'), 'kisi');
  assert.equal(kapsamAdi('arac'), 'arac');
  assert.equal(kapsamAdi('sirket'), 'sirket');
  assert.equal(kapsamAdi('ilan'), 'ilan');
});
test('belge sürümü: sahip anahtarı kapsama göre seçilir', () => {
  const b = { ilan_id: 'i', arac_id: 'a', kullanici_id: 'k', sirket_id: 's' };
  assert.equal(surumSahibi({ kapsam: 'ilan', ...b }), 'i');
  assert.equal(surumSahibi({ kapsam: 'arac', ...b }), 'a');
  assert.equal(surumSahibi({ kapsam: 'kisi', ...b }), 'k');
  assert.equal(surumSahibi({ kapsam: 'sirket', ...b }), 's');
  assert.equal(surumSahibi({ kapsam: 'arac' }), null);
});
