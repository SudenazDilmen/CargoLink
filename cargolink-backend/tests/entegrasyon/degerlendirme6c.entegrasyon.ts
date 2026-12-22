import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, istek } from './yardimci.js';

// Aşama 6c: değerlendirme şirkete bağlanır. Kimlikler "d" ile başlar.
let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const isv = (id: string) => token(id, 'isveren');
const kul = (id: string, rol: string) => db.kullanici.create({ data: { id, rol, email: `${id}@t.co`, telefon: id, ad: id, soyad: 'Test', sifre_hash: 'x' } as any });
const degerlendir = (tok: string, ilan_id: string, puan: number) => istek(T, '/api/degerlendirmeler', { token: tok, method: 'POST', body: { ilan_id, puan, yorum: 'iyi' } });
const sirketPuan = async () => Number((await db.sirket.findUnique({ where: { id: 'da' } }))?.ortalama_puan);

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  for (const id of ['d1', 'd2', 'd3', 'd4']) await kul(id, 'tasiyici');
  await kul('dis', 'isveren');
  await db.tasiyiciProfil.create({ data: { id: 'dp1', kullanici_id: 'd1', kapasite_ton: 10, plaka: '34DA001', hizmet_belgesi: 'x', arac_turu: 'Tir' } as any });
  await db.sirket.create({ data: { id: 'da', tur: 'kurumsal', unvan: 'D Lojistik' } as any });
  const uye = (id: string, k: string, rol: string) => db.sirketUyesi.create({ data: { id, sirket_id: 'da', kullanici_id: k, rol } as any });
  await uye('du1', 'd1', 'sahip'); await uye('du2', 'd2', 'operasyon'); await uye('du3', 'd3', 'surucu'); await uye('du4', 'd4', 'belge_sorumlusu');
  for (const n of [1, 2]) {
    await db.ilan.create({ data: { id: `di${n}`, isveren_id: 'dis', baslik: `Is ${n}`, aciklama: 'a', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 5,
      yukleme_tarihi: new Date(), teslim_tarihi: new Date(), durum: 'tamamlandi' } as any });
    await db.teklif.create({ data: { id: `dt${n}`, ilan_id: `di${n}`, sirket_id: 'da', tasiyici_id: 'd1', teklif_fiyat: 1000, tahmini_sure: '1', mesaj: 'x', durum: 'kabul_edildi', surucu_id: 'd3' } as any });
  }
});
after(async () => { srv.close(); await db.$disconnect(); });

test('6c: işverenin değerlendirmesi şirkete yazılır; şirket ortalaması güncellenir; şirket yetkililerine bildirim gider', async () => {
  const r = await degerlendir(isv('dis'), 'di1', 4);
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  assert.equal((await db.degerlendirme.findFirst({ where: { ilan_id: 'di1', degerlendiren_id: 'dis' } }))?.sirket_id, 'da');
  assert.equal(await sirketPuan(), 4);
  const bil = (k: string) => db.bildirim.count({ where: { kullanici_id: k, tip: 'degerlendirme' } });
  assert.equal(await bil('d1'), 1); assert.equal(await bil('d2'), 1);
  assert.equal(await bil('d3'), 0); assert.equal(await bil('d4'), 0);
  assert.equal((await degerlendir(isv('dis'), 'di1', 5)).durum, 409);
  // ikinci iş: şirket ortalaması iki işin ortalaması olur
  assert.equal((await degerlendir(isv('dis'), 'di2', 2)).durum, 201);
  assert.equal(await sirketPuan(), 3);
});

test('6c: şirket adına işvereni yetkili üye değerlendirir; iş başına tek değerlendirme; yetkisizler yapamaz', async () => {
  assert.equal((await degerlendir(t('d3'), 'di1', 5)).durum, 403);   // sürücü
  assert.equal((await degerlendir(t('d4'), 'di1', 5)).durum, 403);   // belge sorumlusu
  const r = await degerlendir(t('d2'), 'di1', 5);                      // operasyon, şirket adına
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  assert.equal((await degerlendir(t('d1'), 'di1', 3)).durum, 409);   // şirket zaten değerlendirdi (başka üye de tekrar edemez)
  assert.equal((await degerlendir(t('d1'), 'di2', 3)).durum, 201);   // başka iş serbest
  assert.equal((await db.degerlendirme.findMany({ where: { ilan_id: 'di1', degerlendirilen_id: 'dis' } })).length, 1);
});

test('6c: "değerlendirdim" bilgisi şirketin yetkililerine görünür, sürücüye görünmez', async () => {
  const g = (k: string) => istek(T, '/api/degerlendirmeler/ilan/di1/benim', { token: t(k) });
  assert.equal((await g('d1')).json.veri?.puan, 5);    // d2 yazdı, d1 de görür
  assert.equal((await g('d2')).json.veri?.puan, 5);
  assert.equal((await g('d3')).json.veri ?? null, null);
  assert.equal((await istek(T, '/api/degerlendirmeler/ilan/di1/benim', { token: isv('dis') })).json.veri?.puan, 4);
});
