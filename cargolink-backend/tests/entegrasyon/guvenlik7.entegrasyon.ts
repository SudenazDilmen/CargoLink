import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import bcrypt from 'bcryptjs';
import db from '../../src/config/db.js';
import { uygulama, token, istek } from './yardimci.js';

// Aşama 7a: kimlik/yetki, hata sızıntısı, girdi doğrulama. Kimlikler "g" ile başlar.
let srv: Server; let T = '';

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  const sifre_hash = await bcrypt.hash('dogru-sifre', 4);
  const kul = (id: string, rol: string, aktif = true) => db.kullanici.create({ data: { id, rol, aktif, email: `${id}@t.co`, telefon: id, ad: id, soyad: 'T', sifre_hash } as any });
  await kul('gis', 'isveren'); await kul('gtas', 'tasiyici'); await kul('gpasif', 'isveren', false);
  await db.sirket.create({ data: { id: 'gsir', tur: 'bireysel', unvan: 'G Tasiyici' } as any });
  await db.sirketUyesi.create({ data: { id: 'gsu', sirket_id: 'gsir', kullanici_id: 'gtas', rol: 'sahip' } as any });
});
after(async () => { srv.close(); await db.$disconnect(); });

const ilan = (d: object = {}) => ({ sirket_id: 'gsir', beklenen_fiyat: 5000, baslik: 'Konya Ankara', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 10, yukleme_tarihi: '2099-01-10', teslim_tarihi: '2099-01-12', ...d });

test('7a: oturumsuz erişim — değerlendirme listesi artık kimlik ister; bilinmeyen yol JSON 404', async () => {
  assert.equal((await istek(T, '/api/degerlendirmeler/kullanici/gis')).durum, 401);
  assert.equal((await istek(T, '/api/degerlendirmeler/kullanici/gis', { token: token('gtas', 'tasiyici') })).durum, 200);
  const r = await istek(T, '/api/yok-boyle-bir-yol');
  assert.equal(r.durum, 404);
  assert.equal(r.json.basarili, false);
});

test('7a: bozuk JSON ve devasa gövde HTML/yığın izi sızdırmadan JSON hatası döner', async () => {
  const bozuk = await fetch(`${T}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"email": ' });
  assert.equal(bozuk.status, 400);
  const j: any = await bozuk.json();
  assert.equal(j.basarili, false);
  assert.ok(!/at |node_modules|SyntaxError/.test(JSON.stringify(j)));
  const buyuk = await fetch(`${T}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', sifre: 'x'.repeat(200_000) }) });
  assert.equal(buyuk.status, 413);
});

test('7a: iş isteği girdi doğrulaması — Prisma/SQL hatası sızmaz, geçersiz veri kaydedilmez', async () => {
  const is = token('gis', 'isveren');
  const post = (b: object, tok = is) => istek(T, '/api/istekler', { token: tok, method: 'POST', body: b });
  const once = await db.ilan.count({ where: { isveren_id: 'gis' } });
  for (const kotu of [{ yukleme_tarihi: 'yarin' }, { teslim_tarihi: '2027-01-01' }, { tonaj: -5 }, { tonaj: 'abc' }, { baslik: 'a' }, { beklenen_fiyat: 0 }, { cikis_sehri: 'Konya', varis_sehri: 'Konya' }]) {
    const r = await post(ilan(kotu));
    assert.equal(r.durum, 400, JSON.stringify(kotu));
    assert.ok(!/prisma|invocation|column/i.test(JSON.stringify(r.json)), JSON.stringify(r.json));
  }
  assert.equal((await post(ilan({ sirket_id: 'yok' }))).durum, 404);   // olmayan taşıyıcı
  assert.equal(await db.ilan.count({ where: { isveren_id: 'gis' } }), once);
  const ok = await post({ ...ilan(), isveren_id: 'gtas', durum: 'tamamlandi', tonaj: '12.5' });
  assert.equal(ok.durum, 201, JSON.stringify(ok.json));
  const k = await db.ilan.findUnique({ where: { id: ok.json.veri.ilan_id } });
  assert.deepEqual([k?.isveren_id, k?.durum, Number(k?.tonaj), k?.hedef_sirket_id], ['gis', 'aktif', 12.5, 'gsir']);   // sahip ve durum istemciden alınmaz
  assert.equal((await post(ilan(), token('gtas', 'tasiyici'))).durum, 403);
  assert.equal((await istek(T, '/api/istekler', { method: 'POST', body: ilan() })).durum, 401);
  assert.equal((await istek(T, '/api/jobs', { token: is, method: 'POST', body: ilan() })).durum, 404);   // herkese açık ilan açma yolu yok
});

test('7a: giriş — yanlış şifre ve bilinmeyen kullanıcı aynı mesajı verir (kullanıcı sızdırmaz); pasif hesap girmez', async () => {
  const gir = (email: string, sifre: string) => istek(T, '/api/auth/login', { method: 'POST', body: { email, sifre } });
  const a = await gir('gis@t.co', 'yanlis'); const b = await gir('yok@t.co', 'yanlis');
  assert.equal(a.durum, 401); assert.equal(b.durum, 401);
  assert.equal(a.json.mesaj, b.json.mesaj);
  const ok = await gir('gis@t.co', 'dogru-sifre');
  assert.equal(ok.durum, 200, JSON.stringify(ok.json));
  assert.ok(ok.json.veri.token); assert.equal(ok.json.veri.kullanici.sifre_hash, undefined);
  assert.equal((await gir('gpasif@t.co', 'dogru-sifre')).durum, 403);
});
