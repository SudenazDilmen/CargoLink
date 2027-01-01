import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, pdf, istek } from './yardimci.js';

// Aşama 10: ilansız doğrudan iş isteği. İşveren taşıyıcıya istek gönderir → taşıyıcı belgeleri görür, yazışır, kabul eder
// → işveren son onayı verir. Kimlikler "x" ile başlar.
let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const isv = (id: string) => token(id, 'isveren');
const kul = (id: string, rol: string) => db.kullanici.create({ data: { id, rol, email: `${id}@t.co`, telefon: `0555${id}`, ad: id, soyad: 'Test', sifre_hash: 'x' } as any });
const govde = (d: object = {}) => ({ sirket_id: 'xsk', baslik: 'Konya Ankara', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 10, beklenen_fiyat: 9000,
  yukleme_tarihi: '2099-01-10', teslim_tarihi: '2099-01-12', ...d });

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  for (const id of ['xk', 'xk2', 'xb']) await kul(id, 'tasiyici');
  for (const id of ['xis', 'xis2']) await kul(id, 'isveren');
  await db.sirket.create({ data: { id: 'xsk', tur: 'kurumsal', unvan: 'X Lojistik', onaylandi: true } as any });
  await db.sirket.create({ data: { id: 'xsb', tur: 'bireysel', unvan: 'xb Test', onaylandi: true } as any });
  await db.sirketUyesi.create({ data: { id: 'xu1', sirket_id: 'xsk', kullanici_id: 'xk', rol: 'sahip' } as any });
  await db.sirketUyesi.create({ data: { id: 'xu2', sirket_id: 'xsk', kullanici_id: 'xk2', rol: 'operasyon' } as any });
  await db.sirketUyesi.create({ data: { id: 'xu3', sirket_id: 'xsb', kullanici_id: 'xb', rol: 'sahip' } as any });
  await db.arac.create({ data: { id: 'xaK', sirket_id: 'xsk', plaka: '34XK001', arac_turu: 'Tir', kapasite_ton: 20, onaylandi: true } as any });
  await db.arac.create({ data: { id: 'xaB', sirket_id: 'xsb', plaka: '34XB001', arac_turu: 'Tir', kapasite_ton: 20, onaylandi: true } as any });
});
after(async () => { srv.close(); await db.$disconnect(); });

let ilanId = ''; let teklifId = '';

test('10: işveren ilan açmadan taşıyıcıya istek gönderir; ilan herkese açık listede yoktur', async () => {
  assert.equal((await istek(T, '/api/jobs', { token: isv('xis'), method: 'POST', body: govde() })).durum, 404);
  assert.equal((await istek(T, '/api/istekler', { token: t('xk'), method: 'POST', body: govde() })).durum, 403);   // taşıyıcı istek gönderemez
  const r = await istek(T, '/api/istekler', { token: isv('xis'), method: 'POST', body: govde({ istenen_belgeler: ['cmr', 'nakliyat_sigortasi'], aciklama: 'Palet yük' }) });
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  ilanId = r.json.veri.ilan_id; teklifId = r.json.veri.teklif_id;
  const ilan = await db.ilan.findUnique({ where: { id: ilanId } });
  assert.deepEqual([ilan?.hedef_sirket_id, ilan?.durum, ilan?.isveren_id], ['xsk', 'aktif', 'xis']);
  const tk = await db.teklif.findUnique({ where: { id: teklifId } });
  assert.deepEqual([tk?.sirket_id, tk?.durum, Number(tk?.teklif_fiyat)], ['xsk', 'beklemede', 9000]);
  // aynı güzergâh ve tarihe yinelenen istek
  assert.equal((await istek(T, '/api/istekler', { token: isv('xis'), method: 'POST', body: govde() })).durum, 409);
  // şirketin yetkili üyeleri bildirim alır
  const b = await db.bildirim.findMany({ where: { tip: 'is_istegi', link: `/istekler/${ilanId}` } });
  assert.deepEqual(b.map((x) => x.kullanici_id).sort(), ['xk', 'xk2']);
  // işveren gönderdiklerini, taşıyıcı gelenleri görür; başkası göremez
  assert.deepEqual((await istek(T, '/api/istekler/gonderilen', { token: isv('xis') })).json.veri.map((x: any) => x.ilan_id), [ilanId]);
  const gelen = (await istek(T, '/api/istekler/gelen', { token: t('xk2') })).json.veri;
  assert.deepEqual(gelen.map((x: any) => x.ilan_id), [ilanId]);
  assert.equal(gelen[0].tonaj, 10); assert.equal(gelen[0].isveren, 'xis Test');
  assert.equal((await istek(T, '/api/istekler/gelen', { token: t('xb') })).json.veri.length, 0);
  assert.equal((await istek(T, '/api/istekler/gonderilen', { token: isv('xis2') })).json.veri.length, 0);
  // taşıyıcı tarafı iş bilgisini ve istenen belgeleri görür; işveren telefonu henüz görünmez
  const d = await istek(T, `/api/istekler/detay/${ilanId}`, { token: t('xk') });
  assert.equal(d.durum, 200, JSON.stringify(d.json));
  assert.deepEqual(d.json.veri.istenen_belgeler.map((x: any) => x.tur), ['cmr', 'nakliyat_sigortasi']);
  assert.equal(d.json.veri.eksik_belgeler.length, 2);
  assert.equal(JSON.stringify(d.json).includes('0555xis'), false);
  // üçüncü kişiler: detay ve ilan kaydı kapalı
  assert.equal((await istek(T, `/api/istekler/detay/${ilanId}`, { token: isv('xis2') })).durum, 403);
  assert.equal((await istek(T, `/api/istekler/detay/${ilanId}`, { token: t('xb') })).durum, 403);
  assert.equal((await istek(T, `/api/jobs/${ilanId}`, { token: t('xb') })).durum, 404);
  assert.equal((await istek(T, `/api/jobs/${ilanId}`, { token: isv('xis') })).durum, 200);
  assert.equal((await istek(T, `/api/jobs/${ilanId}`, { token: t('xk') })).durum, 200);
});

test('10: işveren, taşıyıcı kabul etmeden onaylayamaz; istenen belgeler yüklenmeden taşıyıcı kabul edemez', async () => {
  assert.equal((await istek(T, `/api/teklifler/${teklifId}/kabul`, { token: isv('xis'), method: 'PATCH' })).durum, 400);
  const eksik = await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('xk'), method: 'POST' });
  assert.equal(eksik.durum, 400);
  assert.match(eksik.json.mesaj, /CMR/i);
  const yukle = (tur: string, k = 'xk') => istek(T, `/api/teklif-belgeleri/ilan/${ilanId}`, { token: t(k), method: 'POST', body: { belge_turu: tur, ...pdf('b') } });
  assert.equal((await yukle('adr_belgesi')).durum, 400);   // istenmeyen tür
  assert.equal((await yukle('cmr')).durum, 201);
  assert.equal((await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('xk'), method: 'POST' })).durum, 400);   // biri hâlâ eksik
  assert.equal((await yukle('nakliyat_sigortasi', 'xk2')).durum, 201);
  // belgeler doğrudan istek kaydına bağlanır; işveren görür
  const d = (await istek(T, `/api/istekler/detay/${ilanId}`, { token: isv('xis') })).json.veri;
  assert.deepEqual(d.belgeler.map((b: any) => b.belge_turu).sort(), ['cmr', 'nakliyat_sigortasi']);
  assert.equal(d.eksik_belgeler.length, 0);
  assert.equal((await istek(T, `/api/belgeler/${d.belgeler[0].id}/dosya-baglanti`, { token: isv('xis') })).durum, 200);
  assert.equal((await istek(T, `/api/belgeler/${d.belgeler[0].id}/dosya-baglanti`, { token: isv('xis2') })).durum, 404);
});

test('10: her mesaj karşı tarafa bildirim gönderir (bildirim birleştirilmez); iki taraf yazışabilir', async () => {
  const once = await db.bildirim.count({ where: { tip: 'yeni_mesaj' } });
  const m1 = await istek(T, `/api/mesajlar/ilan/${ilanId}`, { token: isv('xis'), method: 'POST', body: { mesaj_metni: 'Fiyat konuşalım mı?', alici_id: 'xk' } });
  assert.equal(m1.durum, 201, JSON.stringify(m1.json));
  await istek(T, `/api/mesajlar/ilan/${ilanId}`, { token: isv('xis'), method: 'POST', body: { mesaj_metni: 'Ayrıca yükleme saati 09:00.', alici_id: 'xk' } });
  const m3 = await istek(T, `/api/mesajlar/ilan/${ilanId}`, { token: t('xk2'), method: 'POST', body: { mesaj_metni: 'Olur, 09:00 uygundur.' } });
  assert.equal(m3.durum, 201, JSON.stringify(m3.json));
  const yeni = await db.bildirim.findMany({ where: { tip: 'yeni_mesaj', link: `/istekler/${ilanId}` } });
  assert.equal(await db.bildirim.count({ where: { tip: 'yeni_mesaj' } }) - once, 5);   // 2 mesaj × 2 yetkili + 1 mesaj × işveren
  // iki işveren mesajı: şirketin iki yetkilisine ikişer bildirim; taşıyıcı mesajı: işverene bir bildirim (yazan hariç)
  assert.equal(yeni.filter((b) => b.kullanici_id === 'xis').length, 1);
  assert.equal(yeni.filter((b) => b.kullanici_id !== 'xis').length, 4);
  assert.equal((await istek(T, `/api/mesajlar/ilan/${ilanId}?karsi=xk`, { token: isv('xis') })).json.veri.length, 3);
  assert.equal((await istek(T, `/api/mesajlar/ilan/${ilanId}`, { token: t('xb') })).durum, 403);   // ilgisiz taşıyıcı yazışamaz
});

test('10: taşıyıcı kabul eder → işverene bildirim; işveren son onayı verir → iş başlar, araç atanır, işveren telefonu açılır', async () => {
  const k = await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('xk2'), method: 'POST' });   // operasyon (teklif.ver)
  assert.equal(k.durum, 200, JSON.stringify(k.json));
  assert.equal((await db.teklif.findUnique({ where: { id: teklifId } }))?.durum, 'tasiyici_onayladi');
  assert.equal((await db.ilan.findUnique({ where: { id: ilanId } }))?.durum, 'aktif');              // iş henüz başlamadı
  assert.ok(await db.bildirim.findFirst({ where: { kullanici_id: 'xis', tip: 'istek_kabul', link: `/istekler/${ilanId}` } }));
  assert.equal((await istek(T, `/api/istekler/${teklifId}/kabul`, { token: t('xk'), method: 'POST' })).durum, 400);   // ikinci kez

  const on = await istek(T, `/api/teklifler/${teklifId}/kabul`, { token: isv('xis'), method: 'PATCH' });
  assert.equal(on.durum, 200, JSON.stringify(on.json));
  const tk = await db.teklif.findUnique({ where: { id: teklifId } });
  assert.deepEqual([tk?.durum, tk?.arac_id], ['kabul_edildi', 'xaK']);
  assert.equal((await db.ilan.findUnique({ where: { id: ilanId } }))?.durum, 'eslesme');
  assert.ok(await db.bildirim.findFirst({ where: { kullanici_id: 'xk', tip: 'teklif_kabul' } }));
  const d = await istek(T, `/api/jobs/${ilanId}`, { token: t('xk') });
  assert.equal(d.json.veri.isveren.telefon, '0555xis');   // kabulden sonra taşıyıcı işverene ulaşabilir
});

test('10: taşıyıcı isteği reddedebilir (iş kapanır); işveren de taşıyıcı onayından sonra vazgeçebilir', async () => {
  const r = await istek(T, '/api/istekler', { token: isv('xis2'), method: 'POST', body: govde({ sirket_id: 'xsb', cikis_sehri: 'Izmir', varis_sehri: 'Bursa' }) });
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  assert.equal((await istek(T, `/api/istekler/${r.json.veri.teklif_id}/red`, { token: t('xk'), method: 'POST' })).durum, 403);   // başka şirket
  assert.equal((await istek(T, `/api/istekler/${r.json.veri.teklif_id}/red`, { token: t('xb'), method: 'POST' })).durum, 200);
  assert.equal((await db.ilan.findUnique({ where: { id: r.json.veri.ilan_id } }))?.durum, 'iptal');
  assert.ok(await db.bildirim.findFirst({ where: { kullanici_id: 'xis2', tip: 'istek_red' } }));
  assert.equal((await istek(T, `/api/istekler/${r.json.veri.teklif_id}/kabul`, { token: t('xb'), method: 'POST' })).durum, 400);

  const r2 = await istek(T, '/api/istekler', { token: isv('xis2'), method: 'POST', body: govde({ sirket_id: 'xsb', cikis_sehri: 'Adana', varis_sehri: 'Mersin' }) });
  assert.equal((await istek(T, `/api/istekler/${r2.json.veri.teklif_id}/kabul`, { token: t('xb'), method: 'POST' })).durum, 200);
  assert.equal((await istek(T, `/api/teklifler/${r2.json.veri.teklif_id}/red`, { token: isv('xis2'), method: 'PATCH' })).durum, 200);
  assert.equal((await db.ilan.findUnique({ where: { id: r2.json.veri.ilan_id } }))?.durum, 'iptal');
});

test('10: bireysel taşıyıcı devam eden işteyken yeni isteği kabul edemez', async () => {
  const a = await istek(T, '/api/istekler', { token: isv('xis'), method: 'POST', body: govde({ sirket_id: 'xsb', cikis_sehri: 'Konya', varis_sehri: 'Antalya' }) });
  const b = await istek(T, '/api/istekler', { token: isv('xis'), method: 'POST', body: govde({ sirket_id: 'xsb', cikis_sehri: 'Sivas', varis_sehri: 'Van' }) });
  assert.equal((await istek(T, `/api/istekler/${a.json.veri.teklif_id}/kabul`, { token: t('xb'), method: 'POST' })).durum, 200);
  assert.equal((await istek(T, `/api/teklifler/${a.json.veri.teklif_id}/kabul`, { token: isv('xis'), method: 'PATCH' })).durum, 200);
  assert.equal((await db.teklif.findUnique({ where: { id: a.json.veri.teklif_id } }))?.arac_id, 'xaB');   // tek araç otomatik
  const ikinci = await istek(T, `/api/istekler/${b.json.veri.teklif_id}/kabul`, { token: t('xb'), method: 'POST' });
  assert.equal(ikinci.durum, 400, JSON.stringify(ikinci.json));
  assert.match(ikinci.json.mesaj, /devam eden/i);
});

test('10: araç durumu (boşta/işte/onay bekliyor) ve arıza kontrol bilgisi', async () => {
  const liste = (await istek(T, '/api/araclar', { token: t('xk') })).json.veri;
  assert.equal(liste.find((a: any) => a.id === 'xaK').durum, 'iste');
  assert.equal(liste.find((a: any) => a.id === 'xaK').ariza_var, false);
  const g = await istek(T, '/api/araclar/xaK', { token: t('xk'), method: 'PUT', body: { ariza_var: true, ariza_notu: 'Fren balatası', son_kontrol_tarihi: '2026-12-01' } });
  assert.equal(g.durum, 200, JSON.stringify(g.json));
  const a = (await istek(T, '/api/araclar', { token: t('xk') })).json.veri.find((x: any) => x.id === 'xaK');
  assert.deepEqual([a.ariza_var, a.ariza_notu], [true, 'Fren balatası']);
  assert.equal((await istek(T, '/api/araclar/xaK', { token: t('xk'), method: 'PUT', body: { son_kontrol_tarihi: '2099-01-01' } })).durum, 400);
  assert.equal((await istek(T, '/api/araclar/xaK', { token: t('xk'), method: 'PUT', body: { ariza_var: false } })).durum, 200);
  assert.equal((await db.arac.findUnique({ where: { id: 'xaK' } }))?.ariza_notu, null);
  await db.arac.update({ where: { id: 'xaK' }, data: { onaylandi: false } });
  assert.equal((await istek(T, '/api/araclar', { token: t('xk') })).json.veri[0].durum, 'onay_bekliyor');
});
