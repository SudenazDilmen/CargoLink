import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, pdf, yarin, istek } from './yardimci.js';

let srv: Server; let T = '';
const tIsv = token('k1', 'isveren'), tSahip = token('k2', 'tasiyici'), tSur = token('k3', 'tasiyici'), tAdm = token('k9', 'admin');

before(async () => { srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`; });
after(async () => { srv.close(); await db.$disconnect(); });

test('4b: eski kayıtlar korundu ve sürümlendi (iş evrakı)', async () => {
  const r = await istek(T, '/api/belgeler/ilan/i1', { token: tIsv });
  assert.equal(r.durum, 200);
  const fatura = r.json.veri.liste.find((l: any) => l.tur === 'fatura');
  assert.deepEqual(fatura.belgeler.map((b: any) => b.id).sort(), ['tb1', 'tb2']);
  assert.deepEqual(fatura.belgeler.map((b: any) => b.surum_no).sort(), [1, 2]);
});

test('4b: eski kayıtlar korundu (taşıyıcı belgeleri; sahip görünümü, eski sürücü hesabı artık şirket üyesi değil)', async () => {
  const sahip = await istek(T, '/api/tasiyici-belgeleri', { token: tSahip });
  assert.equal(sahip.durum, 200);
  const arac = sahip.json.veri.araclar.find((a: any) => a.arac_id === 'a1');
  assert.equal(arac.liste.find((k: any) => k.tur === 'arac_ruhsati').durum, 'onaylandi');
  // Sürücülerin giriş hesabı yoktur: eski sürücü hesabının şirket üyeliği pasifleştirildi, kişisel belgeleri kayıtta kalır ama ekranda yoktur
  assert.ok((await istek(T, '/api/tasiyici-belgeleri', { token: tSur })).durum >= 400);
  assert.equal(await db.belge.count({ where: { kullanici_id: 'k3', kapsam: 'kisi' } }) > 0, true);
});

test('4b: iş evrakı yükle → sürüm 3, dosya indirilebilir, imzalı bağlantı çalışır', async () => {
  const y = await istek(T, '/api/belgeler/ilan/i1', { token: tIsv, method: 'POST', body: { belge_turu: 'fatura', ...pdf('yeni fatura') } });
  assert.equal(y.durum, 201, JSON.stringify(y.json));
  const yeni = await db.belge.findUnique({ where: { id: y.json.veri.id } });
  assert.equal(yeni?.kapsam, 'ilan'); assert.equal(yeni?.surum_no, 3); assert.equal(yeni?.yukleyen_id, 'k1');
  const d = await istek(T, `/api/belgeler/${yeni!.id}/dosya`, { token: tIsv });
  assert.equal(d.durum, 200); assert.match(d.metin!, /yeni fatura/);
  const b = await istek(T, `/api/belgeler/${yeni!.id}/dosya-baglanti`, { token: tIsv });
  assert.equal(b.durum, 200);
  const ac = await fetch(b.json.veri.url); assert.equal(ac.status, 200);
  assert.equal((await istek(T, `/api/belgeler/${yeni!.id}/dosya`, { token: tSur })).durum, 403 );
});

test('4b: taşıyıcı belgesi yükle (şirket + kişisel) → sürüm artar, kapsam doğru', async () => {
  const v = await istek(T, '/api/tasiyici-belgeleri', { token: tSahip, method: 'POST', body: { belge_turu: 'vergi_levhasi', ...pdf('vergi 2') } });
  assert.equal(v.durum, 201, JSON.stringify(v.json));
  const bv = await db.belge.findUnique({ where: { id: v.json.veri.id } });
  assert.deepEqual([bv?.kapsam, bv?.surum_no, bv?.sirket_id, bv?.yukleyen_id], ['sirket', 2, 's1', 'k2']);
  // Kurumsal sahip kendi kişisel belgesini (K1 yetki belgesi) yükler: kapsam kisi; sürücü belgesi (ehliyet) kurumsalda istenmez
  const e = await istek(T, '/api/tasiyici-belgeleri', { token: tSahip, method: 'POST', body: { belge_turu: 'yetki_belgesi', gecerlilik_tarihi: yarin(), ...pdf('k1 3') } });
  assert.equal((await istek(T, '/api/tasiyici-belgeleri', { token: tSahip, method: 'POST', body: { belge_turu: 'surucu_ehliyeti', gecerlilik_tarihi: yarin(), ...pdf('ehliyet x') } })).durum, 400);
  assert.equal(e.durum, 201, JSON.stringify(e.json));
  const be = await db.belge.findUnique({ where: { id: e.json.veri.id } });
  assert.deepEqual([be?.kapsam, be?.kullanici_id], ['kisi', 'k2']);
  // eski sürücü hesabı artık belge yükleyemez
  assert.ok((await istek(T, '/api/tasiyici-belgeleri', { token: tSur, method: 'POST', body: { belge_turu: 'surucu_ehliyeti', gecerlilik_tarihi: yarin(), ...pdf('ehliyet 4') } })).durum >= 400);
});

test('4b: eski API ayrımı: yanlış uçtan yanlış kapsamdaki belge açılmaz', async () => {
  assert.equal((await istek(T, '/api/tasiyici-belgeleri/tb1/dosya', { token: tSahip })).durum, 404);
  assert.equal((await istek(T, '/api/belgeler/tr1/dosya', { token: tIsv })).durum, 404);
});

test('4b: yönetici listeleri kapsama göre ayrı ve eksiksiz, karar akışı çalışır', async () => {
  const a = await istek(T, '/api/belgeler/admin', { token: tAdm });
  assert.ok(a.json.veri.every((x: any) => x.ilan));
  const t = await istek(T, '/api/tasiyici-belgeleri/admin', { token: tAdm });
  assert.ok(t.json.veri.length >= 4);
  const bekleyen = (await db.belge.findFirst({ where: { kapsam: 'kisi', durum: 'beklemede', kullanici_id: 'k3' } }))!;
  const k = await istek(T, `/api/tasiyici-belgeleri/${bekleyen.id}/karar`, { token: tAdm, method: 'PATCH', body: { karar: 'onaylandi' } });
  assert.equal(k.durum, 200, JSON.stringify(k.json));
  assert.equal((await db.belge.findUnique({ where: { id: bekleyen.id } }))?.inceleyen_id, 'k9');
});

test('4b: pasif hesabın token\'ı 403 alır (Aşama 1 regresyonu)', async () => {
  await db.kullanici.update({ where: { id: 'k3' }, data: { aktif: false } });
  assert.equal((await istek(T, '/api/tasiyici-belgeleri', { token: tSur })).durum, 403);
  await db.kullanici.update({ where: { id: 'k3' }, data: { aktif: true } });
  await db.kullanici.update({ where: { id: 'k3' }, data: { token_surumu: { increment: 1 } } });
  assert.equal((await istek(T, '/api/tasiyici-belgeleri', { token: tSur })).durum, 401);
  await db.kullanici.update({ where: { id: 'k3' }, data: { token_surumu: 0 } });
});
