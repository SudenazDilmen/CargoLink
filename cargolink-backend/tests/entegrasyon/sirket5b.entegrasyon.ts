import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import express from 'express';
import db from '../../src/config/db.js';
import teklifRoutes from '../../src/routes/teklifRoutes.js';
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
  app.use('/api/teklifler', teklifRoutes); app.use('/api/mesajlar', mesajRoutes); app.use('/api/odemeler', odemeRoutes);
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

test('5b: şirket çalışanı (operasyon) şirket adına teklif verir; sirket_id şirkettir, tasiyici_id teklifi giren kişi', async () => {
  onayiAtla();
  const r = await istek(T, '/api/teklifler', { token: t('g2'), method: 'POST', body: { ilan_id: 'gi1', teklif_fiyat: 5000, tahmini_sure: '2 gün' } });
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  teklifId = r.json.veri.id;
  const k = await db.teklif.findUnique({ where: { id: teklifId } });
  assert.deepEqual([k?.sirket_id, k?.tasiyici_id], ['ga', 'g2']);
  const bil = await db.bildirim.findFirst({ where: { kullanici_id: 'g0', tip: 'yeni_teklif' } });
  assert.match(bil!.mesaj, /G Lojistik/);
});

test('5b: aynı şirketin başka yetkilisi aynı ilana ikinci teklif veremez; teklifi güncelleyebilir; yetkisiz roller yapamaz', async () => {
  assert.equal((await istek(T, '/api/teklifler', { token: t('g1'), method: 'POST', body: { ilan_id: 'gi1', teklif_fiyat: 4000 } })).durum, 409);
  assert.equal((await istek(T, `/api/teklifler/${teklifId}`, { token: t('g1'), method: 'PUT', body: { teklif_fiyat: 4800 } })).durum, 200);   // sahip, başkasının girdiği teklifi günceller
  assert.equal((await istek(T, `/api/teklifler/${teklifId}`, { token: t('g3'), method: 'PUT', body: { teklif_fiyat: 1 } })).durum, 403);        // filo yöneticisi teklif.ver yok
  assert.equal((await istek(T, '/api/teklifler', { token: t('g3'), method: 'POST', body: { ilan_id: 'gi2', teklif_fiyat: 100 } })).durum, 403);
  assert.equal((await istek(T, '/api/teklifler', { token: t('g6'), method: 'POST', body: { ilan_id: 'gi2', teklif_fiyat: 100 } })).durum, 403);  // sürücü
  assert.equal(Number((await db.teklif.findUnique({ where: { id: teklifId } }))?.teklif_fiyat), 4800);
});

test('5b: teklifi giren çalışan şirketten ayrılınca teklif üzerindeki yetkisini kaybeder', async () => {
  await db.sirketUyesi.update({ where: { id: 'gu2' }, data: { aktif: false } });
  assert.equal((await istek(T, `/api/teklifler/${teklifId}`, { token: t('g2'), method: 'PUT', body: { teklif_fiyat: 1 } })).durum, 403);
  const benim = await istek(T, '/api/teklifler/benim', { token: t('g2') });
  assert.equal(benim.json.veri.length, 0);          // artık şirket bağlamı yok; kendi adına bir teklifi de yok
  await db.sirketUyesi.update({ where: { id: 'gu2' }, data: { aktif: true } });
});

test('5b: bireysel taşıyıcı kendi adına verir; şirket çalışanı kendi şirketinin tekliflerini listeler', async () => {
  const r = await istek(T, '/api/teklifler', { token: t('g4'), method: 'POST', body: { ilan_id: 'gi1', teklif_fiyat: 5200 } });
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  assert.equal((await db.teklif.findUnique({ where: { id: r.json.veri.id } }))?.sirket_id, 'gb');
  const a = await istek(T, '/api/teklifler/benim', { token: t('g1') });
  assert.deepEqual(a.json.veri.map((x: any) => x.id), [teklifId]);
  assert.equal((await istek(T, '/api/teklifler/benim', { token: t('g3') })).json.veri.length, 0);  // filo yöneticisi: yalnızca kabul edilen işler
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
