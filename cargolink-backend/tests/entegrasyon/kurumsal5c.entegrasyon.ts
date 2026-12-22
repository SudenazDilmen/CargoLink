import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, istek } from './yardimci.js';

// Aşama 5c: kurumsal özet, sürücüler, taşımalar, alan genişletmeleri. Kimlikler "q" ve "k" ile başlar.
let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const kul = (id: string, ad: string) => db.kullanici.create({ data: { id, rol: 'tasiyici', email: `${id}@t.co`, telefon: id, ad, soyad: 'Test', sifre_hash: 'x' } as any });

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  for (const [id, ad] of [['q1', 'Sahip'], ['q2', 'Surucu1'], ['q3', 'Surucu2'], ['q4', 'Filo'], ['q5', 'DigerSahip'], ['q6', 'Operasyon']]) await kul(id, ad);
  await db.kullanici.create({ data: { id: 'kis', rol: 'isveren', email: 'kis@t.co', telefon: 'kis', ad: 'Isv', soyad: 'T', sifre_hash: 'x' } as any });
  for (const [sid, unvan] of [['ka', 'K Lojistik'], ['kb', 'Diger Nakliyat']]) await db.sirket.create({ data: { id: sid, tur: 'kurumsal', unvan } as any });
  const uye = (id: string, s: string, k: string, rol: string) => db.sirketUyesi.create({ data: { id, sirket_id: s, kullanici_id: k, rol } as any });
  await uye('ku1', 'ka', 'q1', 'sahip'); await uye('ku2', 'ka', 'q2', 'surucu'); await uye('ku3', 'ka', 'q3', 'surucu');
  await uye('ku4', 'ka', 'q4', 'filo_yoneticisi'); await uye('ku5', 'kb', 'q5', 'sahip'); await uye('ku6', 'ka', 'q6', 'operasyon');
  await db.arac.create({ data: { id: 'kaA', sirket_id: 'ka', plaka: '34KA001', arac_turu: 'Tir', kapasite_ton: 20, onaylandi: true } as any });
  await db.arac.create({ data: { id: 'kbA', sirket_id: 'kb', plaka: '34KB001', arac_turu: 'Tir', kapasite_ton: 20 } as any });
  const ilan = (id: string, baslik: string) => db.ilan.create({ data: { id, isveren_id: 'kis', baslik, aciklama: 'a', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 5,
    yukleme_tarihi: new Date(), teslim_tarihi: new Date(Date.now() + 86400000), durum: 'eslesme' } as any });
  await ilan('ki1', 'Is Bir'); await ilan('ki2', 'Is Iki'); await ilan('ki3', 'Baska Sirket Isi');
  const teklif = (id: string, ilan_id: string, sirket_id: string, tasiyici_id: string) => db.teklif.create({ data: { id, ilan_id, sirket_id, tasiyici_id, teklif_fiyat: 1000, tahmini_sure: '2 gün', mesaj: 'x', durum: 'kabul_edildi' } as any });
  await teklif('kt1', 'ki1', 'ka', 'q1'); await teklif('kt2', 'ki2', 'ka', 'q1'); await teklif('kt3', 'ki3', 'kb', 'q5');
  await db.tasima.create({ data: { id: 'kts1', ilan_id: 'ki1', teklif_id: 'kt1', sirket_id: 'ka', durum: 'yolda' } as any });
  await db.tasima.create({ data: { id: 'kts2', ilan_id: 'ki2', teklif_id: 'kt2', sirket_id: 'ka', durum: 'teslim_edildi' } as any });
  await db.tasima.create({ data: { id: 'kts3', ilan_id: 'ki3', teklif_id: 'kt3', sirket_id: 'kb', durum: 'yolda' } as any });
  await db.tasimaAtamasi.create({ data: { tasima_id: 'kts1', arac_id: 'kaA', surucu_id: 'q2', atayan_id: 'q1' } as any });
});
after(async () => { srv.close(); await db.$disconnect(); });

test('5c: özet yalnızca kendi şirketinin sayılarını verir', async () => {
  const r = await istek(T, '/api/sirket/ozet', { token: t('q1') });
  assert.equal(r.durum, 200, JSON.stringify(r.json));
  const o = r.json.veri;
  assert.deepEqual([o.arac.aktif, o.arac.onayli, o.surucu.aktif, o.surucu.musait], [1, 1, 2, 2]);
  assert.deepEqual([o.tasima.devam_eden, o.tasima.tamamlanan, o.tasima.atanmamis], [1, 1, 0]);
  const d = (await istek(T, '/api/sirket/ozet', { token: t('q5') })).json.veri;
  assert.deepEqual([d.arac.aktif, d.surucu.aktif, d.tasima.devam_eden, d.tasima.atanmamis], [1, 0, 1, 1]);   // diğer şirket: atamasız taşıma
});

test('5c: sürücü listesi yetkiye göre; güncelleme doğrulanır ve şirket sınırı korunur', async () => {
  const l = (await istek(T, '/api/sirket/suruculer', { token: t('q1') })).json.veri;
  assert.equal(l.length, 2);
  assert.deepEqual(l.find((x: any) => x.kullanici_id === 'q2').aktif_isler.map((i: any) => i.id), ['ki1']);
  assert.equal((await istek(T, '/api/sirket/suruculer', { token: t('q4') })).durum, 200);   // filo yöneticisi görür
  assert.equal((await istek(T, '/api/sirket/suruculer', { token: t('q2') })).durum, 403);   // sürücü göremez

  const ok = await istek(T, '/api/sirket/suruculer/ku2', { token: t('q6'), method: 'PUT', body: { ehliyet_sinifi: 'ce', ehliyet_gecerlilik: '2030-01-31', musait: false } });
  assert.equal(ok.durum, 200, JSON.stringify(ok.json));
  const s = await db.sirketUyesi.findUnique({ where: { id: 'ku2' } });
  assert.deepEqual([s?.ehliyet_sinifi, s?.ehliyet_gecerlilik?.toISOString().slice(0, 10), s?.musait], ['CE', '2030-01-31', false]);
  assert.equal((await istek(T, '/api/sirket/suruculer/ku2', { token: t('q1'), method: 'PUT', body: { ehliyet_sinifi: 'Z' } })).durum, 400);
  assert.equal((await istek(T, '/api/sirket/suruculer/ku2', { token: t('q1'), method: 'PUT', body: { ehliyet_gecerlilik: '2030-02-31' } })).durum, 400);
  assert.equal((await istek(T, '/api/sirket/suruculer/ku2', { token: t('q4'), method: 'PUT', body: { musait: true } })).durum, 403);   // filo yöneticisi yönetemez
  assert.equal((await istek(T, '/api/sirket/suruculer/ku2', { token: t('q5'), method: 'PUT', body: { musait: true } })).durum, 404); // başka şirket
  assert.equal((await istek(T, '/api/sirket/suruculer/ku1', { token: t('q1'), method: 'PUT', body: { musait: true } })).durum, 404); // sürücü olmayan üye
  assert.equal((await istek(T, '/api/sirket/ozet', { token: t('q1') })).json.veri.surucu.musait, 1);
});

test('5c: taşımalar şirkete göre; sürücü yalnızca kendisine atananı görür', async () => {
  const l = (await istek(T, '/api/sirket/tasimalar', { token: t('q1') })).json.veri;
  assert.deepEqual(l.map((x: any) => x.id).sort(), ['kts1', 'kts2']);
  const t1 = l.find((x: any) => x.id === 'kts1');
  assert.deepEqual([t1.arac.plaka, t1.surucu, t1.durum], ['34KA001', 'Surucu1 Test', 'yolda']);
  assert.deepEqual((await istek(T, '/api/sirket/tasimalar', { token: t('q2') })).json.veri.map((x: any) => x.id), ['kts1']);
  assert.deepEqual((await istek(T, '/api/sirket/tasimalar', { token: t('q3') })).json.veri, []);
  assert.deepEqual((await istek(T, '/api/sirket/tasimalar', { token: t('q5') })).json.veri.map((x: any) => x.id), ['kts3']);
  assert.equal((await istek(T, '/api/sirket/tasimalar', { token: token('kis', 'isveren') })).durum, 403);
});

test('5c: araç ve şirket alan genişletmeleri', async () => {
  const e = await istek(T, '/api/araclar', { token: t('q6'), method: 'POST', body: { plaka: '34 KX 100', arac_turu: 'Tir', kapasite_ton: 18, marka: ' Mercedes ', model_yili: 2021, notlar: 'Dorse dahil' } });
  assert.equal(e.durum, 201, JSON.stringify(e.json));
  const a = await db.arac.findUnique({ where: { id: e.json.veri.id } });
  assert.deepEqual([a?.marka, a?.model_yili, a?.notlar], ['Mercedes', 2021, 'Dorse dahil']);
  assert.equal((await istek(T, '/api/araclar', { token: t('q6'), method: 'POST', body: { plaka: '34 KY 101', arac_turu: 'Tir', kapasite_ton: 18, model_yili: 1900 } })).durum, 400);
  assert.equal((await istek(T, `/api/araclar/${e.json.veri.id}`, { token: t('q6'), method: 'PUT', body: { marka: 'Volvo', model_yili: null } })).durum, 200);
  const g = await db.arac.findUnique({ where: { id: e.json.veri.id } });
  assert.deepEqual([g?.marka, g?.model_yili], ['Volvo', null]);
  assert.ok((await istek(T, '/api/araclar', { token: t('q6') })).json.veri.some((x: any) => x.marka === 'Volvo'));

  const s = await istek(T, '/api/sirket', { token: t('q1'), method: 'PUT', body: { eposta: 'Info@K-Lojistik.com', sehir: 'Konya' } });
  assert.equal(s.durum, 200, JSON.stringify(s.json));
  assert.deepEqual([s.json.veri.sirket.eposta, s.json.veri.sirket.sehir], ['info@k-lojistik.com', 'Konya']);
  assert.equal((await istek(T, '/api/sirket', { token: t('q1'), method: 'PUT', body: { eposta: 'gecersiz' } })).durum, 400);
});
