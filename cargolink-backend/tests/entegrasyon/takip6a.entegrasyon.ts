import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, istek } from './yardimci.js';

// Aşama 6a: aşama ve konum okumaları Tasima/KonumKaydi'ndan; rota sapması şirket ekibine. Kimlikler "m" ile başlar.
// Ilan.tasima_durumu BİLEREK eski değerde ('yukleme_bekleniyor') bırakılır: doğru sonuç yalnızca Tasima kaydı okunursa çıkar.
let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const kul = (id: string, ad: string) => db.kullanici.create({ data: { id, rol: 'tasiyici', email: `${id}@t.co`, telefon: id, ad, soyad: 'Test', sifre_hash: 'x' } as any });
const bildirimSayisi = (kullanici_id: string) => db.bildirim.count({ where: { kullanici_id, tip: 'sapma' } });

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  for (const [id, ad] of [['m1', 'Sahip'], ['m2', 'Operasyon'], ['m3', 'Surucu'], ['m4', 'BelgeSor'], ['m5', 'Surucu2']]) await kul(id, ad);
  await db.kullanici.create({ data: { id: 'mis', rol: 'isveren', email: 'mis@t.co', telefon: 'mis', ad: 'Isv', soyad: 'T', sifre_hash: 'x' } as any });
  await db.tasiyiciProfil.create({ data: { id: 'mp1', kullanici_id: 'm1', kapasite_ton: 10, plaka: '34MA001', hizmet_belgesi: 'x', arac_turu: 'Tir' } as any });
  await db.sirket.create({ data: { id: 'ma', tur: 'kurumsal', unvan: 'M Lojistik' } as any });
  const uye = (id: string, k: string, rol: string) => db.sirketUyesi.create({ data: { id, sirket_id: 'ma', kullanici_id: k, rol } as any });
  await uye('mu1', 'm1', 'sahip'); await uye('mu2', 'm2', 'operasyon'); await uye('mu3', 'm3', 'surucu'); await uye('mu4', 'm4', 'belge_sorumlusu'); await uye('mu5', 'm5', 'surucu');
  await db.arac.create({ data: { id: 'maA', sirket_id: 'ma', plaka: '34MA001', arac_turu: 'Tir', kapasite_ton: 20, onaylandi: true } as any });
  await db.ilan.create({ data: { id: 'mi1', isveren_id: 'mis', baslik: 'Konya Ankara', aciklama: 'a', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 5,
    yukleme_tarihi: new Date(), teslim_tarihi: new Date(Date.now() + 86400000), durum: 'eslesme', tasima_durumu: 'yukleme_bekleniyor' } as any });
  await db.teklif.create({ data: { id: 'mt1', ilan_id: 'mi1', sirket_id: 'ma', tasiyici_id: 'm1', arac_id: 'maA', teklif_fiyat: 1000, tahmini_sure: '2 gün', mesaj: 'x', durum: 'kabul_edildi' } as any });
  await db.tasima.create({ data: { id: 'mts1', ilan_id: 'mi1', teklif_id: 'mt1', sirket_id: 'ma', durum: 'yolda' } as any });
  await db.tasimaAtamasi.create({ data: { tasima_id: 'mts1', arac_id: 'maA', atayan_id: 'm1' } as any });
  // Taşıma izi: Konya yakını. AracKonum (eski kaynak) BİLEREK yok.
  await db.konumKaydi.create({ data: { tasima_id: 'mts1', arac_id: 'maA', enlem: 37.9, boylam: 32.5, zaman: new Date() } as any });
});
after(async () => { srv.close(); await db.$disconnect(); });

test('6a: aşama ve konum Tasima kaydından okunur (ilandaki eski değer yok sayılır)', async () => {
  const r = await istek(T, '/api/takip/ilan/mi1', { token: t('m1') });
  assert.equal(r.durum, 200, JSON.stringify(r.json));
  const v = r.json.veri;
  assert.equal(v.tasima.durum, 'yolda');
  assert.equal(v.tasima.sonraki.durum, 'teslimat_noktasinda');
  assert.ok(v.konum && Math.abs(v.konum.enlem - 37.9) < 1e-9, 'konum KonumKaydi izinden gelmeli');
  assert.equal(v.tasiyici.plaka, '34MA001');
  // işveren de aynı gerçeği görür
  assert.equal((await istek(T, '/api/takip/ilan/mi1', { token: token('mis', 'isveren') })).json.veri.tasima.durum, 'yolda');
});

test('6a: aracı değiştirme kuralı da Tasima aşamasına bakar (yolda iken değişmez)', async () => {
  const r = await istek(T, '/api/araclar/ilan/mi1/ata', { token: t('m2'), method: 'POST', body: { arac_id: 'maA' } });
  assert.equal(r.durum, 400, JSON.stringify(r.json));
  const a = await istek(T, '/api/araclar/ilan/mi1', { token: t('m2') });
  assert.equal(a.durum, 200);
  assert.equal(a.json.veri.degistirilebilir, false);
});

test('6a: rota sapması şirketin yetkililerine ve işverene gider; diğer üyelere gitmez; tekrar bildirimi bastırılır', async () => {
  const gonder = () => istek(T, '/api/takip/ilan/mi1/konum', { token: t('m2'), method: 'POST', body: { enlem: 36.9, boylam: 30.7 } });   // Antalya: güzergâhtan çok uzak
  const r = await gonder();
  assert.equal(r.durum, 200, JSON.stringify(r.json));
  for (const k of ['m1', 'm2']) assert.equal(await bildirimSayisi(k), 1, `${k} bildirim almalı`);
  assert.equal(await bildirimSayisi('mis'), 1);
  assert.equal(await bildirimSayisi('m4'), 0, 'belge sorumlusu almamalı');
  assert.equal(await bildirimSayisi('m3'), 0, 'eski sürücü rolü almamalı');
  assert.equal(await bildirimSayisi('m5'), 0);
  await gonder();   // 30 dk içinde ikinci uyarı yok
  for (const k of ['m1', 'm2', 'mis']) assert.equal(await bildirimSayisi(k), 1, `${k} ikinci kez almamalı`);
  const d = (await istek(T, '/api/takip/ilan/mi1', { token: t('m1') })).json.veri;
  assert.equal(d.sapma.sapti, true);
});

test('6a: konumu yalnızca yazma yetkisi olan gönderir; belge sorumlusu ve eski sürücü rolü gönderemez; sürücü bilgisi takipte görünür', async () => {
  const g = (k: string) => istek(T, '/api/takip/ilan/mi1/konum', { token: t(k), method: 'POST', body: { enlem: 37.9, boylam: 32.5 } });
  assert.equal((await g('m4')).durum, 403);
  assert.equal((await g('m5')).durum, 403);
  assert.equal((await g('m3')).durum, 403);   // sürücünün artık hesabı/yetkisi yok
  assert.equal((await g('m2')).durum, 200);   // operasyon sorumlusu
  // sürücü bilgisi tutulmaz; iletişim şirket yetkilisi üzerindendir ve iş onaylandığı için işverene görünür
  const isv = (await istek(T, '/api/takip/ilan/mi1', { token: token('mis', 'isveren') })).json.veri;
  assert.equal(isv.surucu, undefined);
  assert.ok(isv.iletisim && isv.iletisim.unvan && isv.iletisim.telefon);
  assert.equal((await istek(T, '/api/takip/ilan/mi1', { token: t('m3') })).durum, 403);
});
