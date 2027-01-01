import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, istek } from './yardimci.js';

// Aşama 11: taşıyıcı profili (yük türleri, hakkında), araç fotoğrafları, işverenin taşıyıcıyı incelemesi, yük türü süzgeci. Kimlikler "w" ile başlar.
let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const isv = (id: string) => token(id, 'isveren');
const kul = (id: string, rol: string) => db.kullanici.create({ data: { id, rol, email: `${id}@t.co`, telefon: `0556${id}`, ad: id, soyad: 'Test', sifre_hash: 'x' } as any });
const jpeg = () => ({ icerik_base64: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('x'.repeat(64))]).toString('base64') });
const ara = (q: Record<string, string>) => istek(T, `/api/eslestirme/tasiyicilar?${new URLSearchParams(q)}`, { token: isv('wis') });

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  await kul('wk', 'tasiyici'); await kul('wk2', 'tasiyici'); await kul('wis', 'isveren');
  await db.sirket.create({ data: { id: 'wsk', tur: 'kurumsal', unvan: 'W Lojistik', onaylandi: true, sehir: 'Konya', deneyim_yili: 7 } as any });
  await db.sirket.create({ data: { id: 'wsk2', tur: 'kurumsal', unvan: 'V Nakliyat', onaylandi: true } as any });
  await db.sirketUyesi.create({ data: { id: 'wu1', sirket_id: 'wsk', kullanici_id: 'wk', rol: 'sahip' } as any });
  await db.sirketUyesi.create({ data: { id: 'wu2', sirket_id: 'wsk2', kullanici_id: 'wk2', rol: 'sahip' } as any });
  await db.arac.create({ data: { id: 'waA', sirket_id: 'wsk', plaka: '42WW001', arac_turu: 'Tir', kapasite_ton: 20, marka: 'Volvo', onaylandi: true } as any });
  await db.arac.create({ data: { id: 'waB', sirket_id: 'wsk2', plaka: '06WV001', arac_turu: 'Kamyon', kapasite_ton: 10 } as any });
  // geçmiş iş (tamamlanmış) ve devam eden iş
  await db.kullanici.create({ data: { id: 'wis2', rol: 'isveren', email: 'wis2@t.co', telefon: '0556wis2', ad: 'Musteri', soyad: 'Gizli', sifre_hash: 'x' } as any });
  const ilan = (id: string, durum: string, cikis: string, varis: string) => db.ilan.create({ data: { id, isveren_id: 'wis2', baslik: `I ${id}`, aciklama: 'a', cikis_sehri: cikis, varis_sehri: varis, yuk_turu: 'Gıda', tonaj: 12,
    yukleme_tarihi: new Date(Date.now() - 9 * 86400000), teslim_tarihi: new Date(Date.now() - 5 * 86400000), durum } as any });
  await ilan('wi1', 'tamamlandi', 'Konya', 'Ankara'); await ilan('wi2', 'eslesme', 'Ankara', 'İzmir');
  for (const [id, ilanId] of [['wt1', 'wi1'], ['wt2', 'wi2']]) await db.teklif.create({ data: { id, ilan_id: ilanId, tasiyici_id: 'wk', sirket_id: 'wsk', arac_id: 'waA', teklif_fiyat: 77777, tahmini_sure: 'x', mesaj: '', durum: 'kabul_edildi' } as any });
});
after(async () => { srv.close(); await db.$disconnect(); });

test('11: taşıyıcı profilini günceller (yük türleri, hakkında); geçersiz tür reddedilir', async () => {
  assert.equal((await istek(T, '/api/sirket', { token: t('wk'), method: 'PUT', body: { yuk_turleri: ['Gıda', 'Uydurma'] } })).durum, 400);
  const r = await istek(T, '/api/sirket', { token: t('wk'), method: 'PUT', body: { yuk_turleri: ['Gıda', 'Tekstil', 'Gıda'], hakkinda: '7 yıldır Konya çıkışlı taşıma.' } });
  assert.equal(r.durum, 200, JSON.stringify(r.json));
  assert.deepEqual([...r.json.veri.sirket.yuk_turleri].sort(), ['Gıda', 'Tekstil']);
  assert.equal(r.json.veri.sirket.hakkinda, '7 yıldır Konya çıkışlı taşıma.');
});

test('11: araç fotoğrafı yükleme — yalnızca JPG/PNG, araç başına 5, başka şirketin aracına yüklenemez', async () => {
  const yukle = (k: string, arac: string, g: object = jpeg()) => istek(T, `/api/araclar/${arac}/fotograf`, { token: t(k), method: 'POST', body: g });
  assert.equal((await yukle('wk', 'waA', { icerik_base64: Buffer.from('%PDF-1.4 x').toString('base64') })).durum, 400);
  assert.equal((await yukle('wk', 'waA', { icerik_base64: Buffer.from('düz metin').toString('base64') })).durum, 400);
  assert.equal((await yukle('wk', 'waB')).durum, 404);                 // başka şirketin aracı
  assert.equal((await istek(T, '/api/araclar/waA/fotograf', { token: isv('wis'), method: 'POST', body: jpeg() })).durum, 403);
  for (let i = 0; i < 5; i++) assert.equal((await yukle('wk', 'waA')).durum, 201);
  assert.equal((await yukle('wk', 'waA')).durum, 400);                 // 6. fotoğraf
  const liste = (await istek(T, '/api/araclar', { token: t('wk') })).json.veri.find((a: any) => a.id === 'waA');
  assert.equal(liste.fotograflar.length, 5);
  // silme: yalnızca kendi aracının fotoğrafı
  assert.equal((await istek(T, `/api/araclar/waA/fotograf/${liste.fotograflar[0]}`, { token: t('wk2'), method: 'DELETE' })).durum, 404);
  assert.equal((await istek(T, `/api/araclar/waA/fotograf/${liste.fotograflar[0]}`, { token: t('wk'), method: 'DELETE' })).durum, 200);
  assert.equal((await yukle('wk', 'waA')).durum, 201);
});

test('11: işveren taşıyıcıyı inceler — bilgi, geçmiş işler, araçlar ve fotoğraflar; iletişim/ücret/müşteri sızmaz', async () => {
  const r = await istek(T, '/api/tasiyici-profil/wsk', { token: isv('wis') });
  assert.equal(r.durum, 200, JSON.stringify(r.json));
  const v = r.json.veri;
  assert.deepEqual([v.bilgi.ad, v.bilgi.tur, v.bilgi.sehir, v.bilgi.deneyim_yili, v.bilgi.tamamlanan_is, v.bilgi.devam_eden_is], ['W Lojistik', 'kurumsal', 'Konya', 7, 1, 1]);
  assert.deepEqual([...v.bilgi.yuk_turleri].sort(), ['Gıda', 'Tekstil']);
  assert.deepEqual(v.gecmis_isler.map((x: any) => [x.cikis, x.varis, x.yuk_turu]), [['Konya', 'Ankara', 'Gıda']]);
  assert.equal(v.araclar.length, 1);
  assert.equal(v.araclar[0].fotograflar.length, 5);
  assert.equal(v.araclar[0].durum, 'iste');                            // devam eden işi var
  assert.ok(!v.araclar[0].plaka.includes('001') || v.araclar[0].plaka.includes('•'));   // plaka kısmen gizli
  const govde = JSON.stringify(r.json);
  assert.ok(!/0556|@t\.co|77777|Musteri|Gizli/.test(govde), 'iletişim, ücret ve müşteri adı görünmemeli');
  assert.equal((await istek(T, '/api/tasiyici-profil/wsk', { token: t('wk2') })).durum, 403);   // taşıyıcı başkasını inceleyemez
  assert.equal((await istek(T, '/api/tasiyici-profil/yok', { token: isv('wis') })).durum, 404);
});

test('11: araç fotoğrafı bağlantısı — işveren ve aracın şirketi açar, başka şirket açamaz; dosya içerik tipiyle gelir', async () => {
  const foto = (await istek(T, '/api/tasiyici-profil/wsk', { token: isv('wis') })).json.veri.araclar[0].fotograflar[0];
  const b = await istek(T, `/api/tasiyici-profil/foto/${foto}/baglanti`, { token: isv('wis') });
  assert.equal(b.durum, 200, JSON.stringify(b.json));
  const dosya = await fetch(b.json.veri.url.replace(/^https?:\/\/[^/]+/, T));
  assert.equal(dosya.status, 200);
  assert.equal(dosya.headers.get('content-type'), 'image/jpeg');
  assert.equal((await istek(T, `/api/tasiyici-profil/foto/${foto}/baglanti`, { token: t('wk') })).durum, 200);
  assert.equal((await istek(T, `/api/tasiyici-profil/foto/${foto}/baglanti`, { token: t('wk2') })).durum, 404);
});

test('11: taşıyıcı aramada yük türü süzgeci — yalnızca o türü beyan edenler çıkar; geçersiz tür 400', async () => {
  const ad = (r: any) => r.json.veri.sonuclar.map((x: any) => x.ad).filter((a: string) => ['W Lojistik', 'V Nakliyat'].includes(a));
  assert.deepEqual(ad(await ara({})).sort(), ['V Nakliyat', 'W Lojistik']);
  assert.deepEqual(ad(await ara({ yuk_turu: 'Gıda' })), ['W Lojistik']);
  assert.deepEqual(ad(await ara({ yuk_turu: 'Kimya' })), []);
  const tarihli = await ara({ cikis: 'Konya', varis: 'Ankara', tarih: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10), yuk_turu: 'Gıda', yaricap: '3000' });
  assert.equal(tarihli.durum, 200, JSON.stringify(tarihli.json));
  assert.deepEqual(ad(tarihli), ['W Lojistik']);
  assert.equal((await ara({ yuk_turu: 'Uydurma' })).durum, 400);
  assert.ok((await ara({ yuk_turu: 'Gıda' })).json.veri.sonuclar[0].sirket_id);
});
