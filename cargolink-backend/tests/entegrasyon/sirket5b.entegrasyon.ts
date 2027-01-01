import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import express from 'express';
import db from '../../src/config/db.js';
import teklifRoutes from '../../src/routes/teklifRoutes.js';
import istekRoutes from '../../src/routes/istekRoutes.js';
import mesajRoutes from '../../src/routes/mesajRoutes.js';
import odemeRoutes from '../../src/routes/odemeRoutes.js';
import { token, istek } from './yardimci.js';

// Aşama 5b: teklif / mesaj / ödeme şirket adına. Kendi verisini kurar (kimlikler "g" ile başlar).
let srv: Server; let T = '';
const t = (id: string, rol = 'tasiyici') => token(id, rol);
const kul = (id: string, ad: string, rol = 'tasiyici') => db.kullanici.create({ data: { id, rol, email: `${id}@t.co`, telefon: id, ad, soyad: 'Test', sifre_hash: 'x' } as any });
let teklifId = '';

before(async () => {
  const app = express(); app.use(express.json());
  app.use('/api/teklifler', teklifRoutes); app.use('/api/istekler', istekRoutes); app.use('/api/mesajlar', mesajRoutes); app.use('/api/odemeler', odemeRoutes);
  srv = app.listen(0); T = `http://localhost:${(srv.address() as any).port}`;

  await kul('g0', 'Isveren', 'isveren');
  for (const [id, ad] of [['g1', 'Sahip'], ['g2', 'Operasyon'], ['g3', 'Filo'], ['g4', 'Bireysel'], ['g5', 'Yonetici'], ['g6', 'Sofor']]) await kul(id, ad);
  await db.sirket.create({ data: { id: 'ga', tur: 'kurumsal', unvan: 'G Lojistik', onaylandi: true } as any });
  await db.sirket.create({ data: { id: 'gb', tur: 'bireysel', unvan: 'Bireysel Tasiyici', onaylandi: true } as any });
  const uye = (id: string, s: string, k: string, rol: string) => db.sirketUyesi.create({ data: { id, sirket_id: s, kullanici_id: k, rol } as any });
  await uye('gu1', 'ga', 'g1', 'sahip'); await uye('gu2', 'ga', 'g2', 'operasyon'); await uye('gu3', 'ga', 'g3', 'filo_yoneticisi');
  await uye('gu5', 'ga', 'g5', 'yonetici'); await uye('gu6', 'ga', 'g6', 'surucu'); await uye('gu4', 'gb', 'g4', 'sahip');
  for (const [pid, kid, plaka] of [['gp1', 'g1', '06G001'], ['gp4', 'g4', '06G004']])
    await db.tasiyiciProfil.create({ data: { id: pid, kullanici_id: kid, kapasite_ton: 10, plaka, hizmet_belgesi: 'x', arac_turu: 'Tir', onaylandi: true } as any });
  const ilan = (id: string) => db.ilan.create({ data: { id, isveren_id: 'g0', baslik: `Ilan ${id}`, aciklama: 'a', cikis_sehri: 'Ankara', varis_sehri: 'Izmir',
    yuk_turu: 'genel', tonaj: 10, yukleme_tarihi: new Date(Date.now() + 86400000), teslim_tarihi: new Date(Date.now() + 3 * 86400000) } as any });
  await ilan('gi1'); await ilan('gi2');
});
after(async () => { srv.close(); await db.$disconnect(); });

// Şirketin ve kişilerin belge onayı bu testin konusu değildir; onay hesabı ayrıca test edilir
import * as tbs from '../../src/services/tasiyiciBelgeService.js';
const onayiAtla = () => { (tbs.TasiyiciBelgeService as any).onayiDogrula = async () => {}; };

test('5b: şirket isteği kabul yetkisi teklif.ver rolünde: operasyon kabul eder; filo yöneticisi ve sürücü edemez', async () => {
  onayiAtla();
  // İşveren gi1 için şirkete doğrudan istek gönderir (hedef şirket ga; sohbet/ödeme anahtarı teklifi giren kişi g2)
  await db.ilan.update({ where: { id: 'gi1' }, data: { hedef_sirket_id: 'ga' } });
  const k = await db.teklif.create({ data: { ilan_id: 'gi1', tasiyici_id: 'g2', sirket_id: 'ga', teklif_fiyat: 4800, tahmini_sure: 'x', mesaj: '' } });
  teklifId = k.id;
  assert.equal((await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('g3'), method: 'POST' })).durum, 403);   // filo yöneticisi teklif.ver yok
  assert.equal((await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('g6'), method: 'POST' })).durum, 403);   // sürücü
  assert.equal((await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('g4'), method: 'POST' })).durum, 403);   // başka şirket
  const ok = await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('g1'), method: 'POST' });                 // sahip
  assert.equal(ok.durum, 200, JSON.stringify(ok.json));
  assert.equal((await db.teklif.findUnique({ where: { id: teklifId } }))?.durum, 'tasiyici_onayladi');
  const bil = await db.bildirim.findFirst({ where: { kullanici_id: 'g0', tip: 'istek_kabul' } });
  assert.ok(bil);
  await db.teklif.update({ where: { id: teklifId }, data: { durum: 'beklemede' } });
});

test('5b: teklifi giren çalışan şirketten ayrılınca isteğe karar yetkisini kaybeder; şirket çalışanı şirketin isteklerini listeler', async () => {
  await db.sirketUyesi.update({ where: { id: 'gu2' }, data: { aktif: false } });
  assert.equal((await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('g2'), method: 'POST' })).durum, 403);
  await db.sirketUyesi.update({ where: { id: 'gu2' }, data: { aktif: true } });
  const a = await istek(T, '/api/istekler/gelen', { token: t('g1') });
  assert.deepEqual(a.json.veri.map((x: any) => x.teklif_id), [teklifId]);
  assert.equal((await istek(T, '/api/istekler/gelen', { token: t('g3') })).durum, 403);   // filo yöneticisi
  assert.equal((await istek(T, '/api/istekler/gelen', { token: t('g4') })).json.veri.length, 0);
});

test('5b: sohbet şirkete bağlıdır — her yetkili üye aynı yazışmayı görür ve şirket adına yazar', async () => {
  const m1 = await istek(T, '/api/mesajlar/ilan/gi1', { token: t('g2'), method: 'POST', body: { mesaj_metni: 'Merhaba, yarın yüklemeye hazırız.' } });
  assert.equal(m1.durum, 201, JSON.stringify(m1.json));
  const kayit = await db.mesaj.findUnique({ where: { id: m1.json.veri.id } });
  assert.deepEqual([kayit?.gonderen_id, kayit?.yazan_id, kayit?.sirket_id, kayit?.alici_id], ['g2', 'g2', 'ga', 'g0']);

  // işveren cevap verir (şirketin iletişim kişisi = teklifi giren kişi)
  const c = await istek(T, '/api/mesajlar/ilan/gi1', { token: t('g0', 'isveren'), method: 'POST', body: { mesaj_metni: 'Tamam, teşekkürler.', alici_id: 'g2' } });
  assert.equal(c.durum, 201, JSON.stringify(c.json));
  // şirket sahibi (teklifi girmeyen kişi) aynı yazışmayı görür; gelen mesajlar onun için de okundu olur; kendi mesajı yok
  const sahip = await istek(T, '/api/mesajlar/ilan/gi1', { token: t('g1') });
  assert.equal(sahip.durum, 200, JSON.stringify(sahip.json));
  assert.deepEqual(sahip.json.veri.map((x: any) => [x.mesaj_metni.slice(0, 5), x.benim]), [['Merha', true], ['Tamam', false]]);
  assert.equal(sahip.json.veri[0].yazan, 'Operasyon Test');
  // şirket sahibi yazınca gerçek yazan g1, sohbet anahtarı g2
  const m2 = await istek(T, '/api/mesajlar/ilan/gi1', { token: t('g1'), method: 'POST', body: { mesaj_metni: 'Sahibi olarak ekliyorum.' } });
  const k2 = await db.mesaj.findUnique({ where: { id: m2.json.veri.id } });
  assert.deepEqual([k2?.gonderen_id, k2?.yazan_id, k2?.sirket_id], ['g2', 'g1', 'ga']);
  // yetkisiz roller (filo yöneticisi, sürücü) ve başka şirket sohbeti göremez
  assert.equal((await istek(T, '/api/mesajlar/ilan/gi1', { token: t('g3') })).durum, 403);
  assert.equal((await istek(T, '/api/mesajlar/ilan/gi1', { token: t('g6') })).durum, 403);
  // işveren okuyunca okundu
  const isv = await istek(T, '/api/mesajlar/ilan/gi1?karsi=g2', { token: t('g0', 'isveren') });
  assert.equal(isv.durum, 200, JSON.stringify(isv.json));
  assert.equal(isv.json.veri.filter((x: any) => x.benim).length, 1);
});

test('5b: ödeme şirkete bağlanır; yalnızca sahip/yönetici görür; operasyon ve filo yöneticisi göremez', async () => {
  await db.teklif.update({ where: { id: teklifId }, data: { durum: 'kabul_edildi' } });
  await db.ilan.update({ where: { id: 'gi1' }, data: { durum: 'eslesme' } });
  const e = await istek(T, '/api/odemeler/ilan/gi1/emanet', { token: t('g0', 'isveren'), method: 'POST' });
  assert.equal(e.durum, 201, JSON.stringify(e.json));
  const odeme = await db.odeme.findUnique({ where: { ilan_id: 'gi1' } });
  assert.deepEqual([odeme?.sirket_id, odeme?.tasiyici_id], ['ga', 'g2']);
  assert.equal((await istek(T, '/api/odemeler/ilan/gi1', { token: t('g1') })).durum, 200);   // sahip
  assert.equal((await istek(T, '/api/odemeler/ilan/gi1', { token: t('g5') })).durum, 200);   // yönetici
  assert.equal((await istek(T, '/api/odemeler/ilan/gi1', { token: t('g2') })).durum, 403);   // operasyon (teklifi giren olsa bile)
  assert.equal((await istek(T, '/api/odemeler/ilan/gi1', { token: t('g3') })).durum, 403);   // filo yöneticisi
  assert.equal((await istek(T, '/api/odemeler/ilan/gi1', { token: t('g4') })).durum, 403);   // başka şirket
  // bildirim: yalnızca ödeme yetkilileri
  const al = (await db.bildirim.findMany({ where: { tip: 'odeme_emanette' } })).map(b => b.kullanici_id).sort();
  assert.deepEqual(al, ['g1', 'g5']);
});
