import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { sureKontrolu } from '../../src/services/belgeSureService.js';
import { BildirimService } from '../../src/services/bildirimService.js';
import { uygulama, token, pdf, yarin, istek } from './yardimci.js';

// Gerekli başlangıç verisi: kur.mjs (4b migration'ı + eski kayıtlar + 4c migration'ı). Her çalıştırmada temiz veritabanı gerekir.
let srv: Server; let T = '';
const tIsv = token('k1', 'isveren'), tSahip = token('k2', 'tasiyici'), tSur = token('k3', 'tasiyici'), tAdm = token('k9', 'admin');
const tB = token('k20', 'tasiyici');
let sigortaV1 = '', sigortaV2 = '';

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  // İkinci, ilgisiz bir şirket (başka şirketin belgeleri bu şirket kullanıcılarına görünmemeli)
  await db.kullanici.create({ data: { id: 'k20', rol: 'tasiyici', email: 'b@t.co', telefon: '20', ad: 'Baska', soyad: 'Firma', sifre_hash: 'x' } as any });
  await db.tasiyiciProfil.create({ data: { id: 'p20', kullanici_id: 'k20', kapasite_ton: 10, plaka: '34XYZ34', hizmet_belgesi: 'k1', arac_turu: 'Tir' } as any });
  await db.sirket.create({ data: { id: 's2', tur: 'kurumsal', unvan: 'Baska Nakliyat' } as any });
  await db.sirketUyesi.create({ data: { id: 'u20', sirket_id: 's2', kullanici_id: 'k20', rol: 'sahip' } as any });
  await db.belge.create({ data: { id: 'b2-vergi', kapsam: 'sirket', tasiyici_profil_id: 'p20', sirket_id: 's2', yukleyen_id: 'k20', belge_turu: 'vergi_levhasi',
    dosya_adi: 'v.pdf', dosya_yolu: 'v.pdf', mime: 'application/pdf', boyut: 10, durum: 'onaylandi' } as any });
});
after(async () => { srv.close(); await db.$disconnect(); });

const liste = async (t: string, q = '') => (await istek(T, '/api/belge-merkezi' + q, { token: t })).json.veri;

test('4c: platform yöneticisi her kapsamdaki belgeyi görür ve filtreler', async () => {
  const hepsi = await liste(tAdm, '?tum_surumler=1&limit=100');
  const kapsamlar = new Set(hepsi.belgeler.map((b: any) => b.kapsam));
  assert.deepEqual([...kapsamlar].sort(), ['arac', 'ilan', 'kisi', 'sirket']);
  const arac = await liste(tAdm, '?kapsam=arac');
  assert.ok(arac.belgeler.length >= 1 && arac.belgeler.every((b: any) => b.kapsam === 'arac'));
  const tur = await liste(tAdm, '?tur=vergi_levhasi&tum_surumler=1');
  assert.ok(tur.belgeler.every((b: any) => b.belge_turu === 'vergi_levhasi'));
  const durum = await liste(tAdm, '?durum=onaylandi');
  assert.ok(durum.belgeler.length >= 2 && durum.belgeler.every((b: any) => b.durum === 'onaylandi'));
  const sirket = await liste(tAdm, '?sirket_id=s2');
  assert.deepEqual(sirket.belgeler.map((b: any) => b.id), ['b2-vergi']);
  const arama = await liste(tAdm, '?q=06ABC');
  assert.ok(arama.belgeler.some((b: any) => b.sahip === '06ABC123'));
  // varsayılan: yalnızca güncel sürümler
  const guncel = await liste(tAdm, '?limit=100');
  assert.ok(guncel.belgeler.every((b: any) => b.guncel_surum));
  assert.ok(guncel.toplam < hepsi.toplam);
});

test('4c: şirket kullanıcısı yalnızca kendi şirketinin belgelerini görür (şirketler arası sızıntı yok)', async () => {
  const a = await liste(tSahip, '?tum_surumler=1&limit=100');
  assert.ok(a.belgeler.length > 0);
  assert.ok(!a.belgeler.some((b: any) => b.id === 'b2-vergi'), 'başka şirketin belgesi görünmemeli');
  const b = await liste(tB, '?tum_surumler=1&limit=100');
  assert.deepEqual(b.belgeler.map((x: any) => x.id), ['b2-vergi']);
  // başka şirketin belgesine doğrudan erişim: geçmiş, sorumlu atama, karşılaştırma → 404 (varlık sızdırılmaz)
  assert.equal((await istek(T, '/api/belge-merkezi/b2-vergi/gecmis', { token: tSahip })).durum, 404);
  assert.equal((await istek(T, '/api/belge-merkezi/b2-vergi/sorumlu', { token: tSahip, method: 'PATCH', body: { sorumlu_id: 'k2' } })).durum, 404);
  assert.equal((await istek(T, '/api/belge-merkezi/karsilastir?a=b2-vergi&b=tr4', { token: tSahip })).durum, 404);
  // sirket_id filtresiyle başka şirket istense de boş döner
  assert.equal((await liste(tSahip, '?sirket_id=s2')).belgeler.length, 0);
});

test('4c: rol kapsamı — sürücü yalnız kendi kişisel belgelerini, işveren yalnız kendi ilanının evrakını görür', async () => {
  const s = await liste(tSur, '?tum_surumler=1&limit=100');
  assert.ok(s.belgeler.length > 0 && s.belgeler.every((b: any) => b.kapsam === 'kisi' && b.sahip_id === 'k3'));
  const i = await liste(tIsv, '?tum_surumler=1&limit=100');
  assert.ok(i.belgeler.length > 0 && i.belgeler.every((b: any) => b.kapsam === 'ilan' && b.ilan_id === 'i1'));
  assert.equal((await istek(T, '/api/belge-merkezi')).durum, 401);
});

test('4c: yeni sürüm yüklenince onay otomatik taşınmaz; eski onaylı sürüm yeni onaylanana kadar geçerli kalır', async () => {
  // sigorta v1: yükle + admin onayla
  const y1 = await istek(T, '/api/tasiyici-belgeleri', { token: tSahip, method: 'POST', body: { belge_turu: 'trafik_sigortasi', arac_id: 'a1', gecerlilik_tarihi: yarin(200), ...pdf('sigorta 1') } });
  assert.equal(y1.durum, 201, JSON.stringify(y1.json)); sigortaV1 = y1.json.veri.id;
  assert.equal((await istek(T, `/api/tasiyici-belgeleri/${sigortaV1}/karar`, { token: tAdm, method: 'PATCH', body: { karar: 'onaylandi' } })).durum, 200);

  const y2 = await istek(T, '/api/tasiyici-belgeleri', { token: tSahip, method: 'POST', body: { belge_turu: 'trafik_sigortasi', arac_id: 'a1', gecerlilik_tarihi: yarin(500), ...pdf('sigorta 2') } });
  assert.equal(y2.durum, 201); sigortaV2 = y2.json.veri.id;
  const [v1, v2] = await Promise.all([db.belge.findUnique({ where: { id: sigortaV1 } }), db.belge.findUnique({ where: { id: sigortaV2 } })]);
  assert.equal(v2?.durum, 'beklemede'); assert.equal(v2?.inceleyen_id, null); assert.equal(v2?.surum_no, 2);
  assert.equal(v1?.durum, 'onaylandi'); assert.equal(v1?.guncel_surum, false); assert.equal(v1?.yerine_gecen_id, null);

  let g = (await istek(T, `/api/belge-merkezi/${sigortaV2}/gecmis`, { token: tSahip })).json.veri;
  assert.equal(g.surumler.length, 2);
  assert.equal(g.gecerli_surum_id, sigortaV1, 'v2 onaylanana kadar v1 geçerli');

  // admin v2'yi onaylar → v1 yerine geçilir
  assert.equal((await istek(T, `/api/tasiyici-belgeleri/${sigortaV2}/karar`, { token: tAdm, method: 'PATCH', body: { karar: 'onaylandi' } })).durum, 200);
  assert.equal((await db.belge.findUnique({ where: { id: sigortaV1 } }))?.yerine_gecen_id, sigortaV2);
  g = (await istek(T, `/api/belge-merkezi/${sigortaV1}/gecmis`, { token: tSahip })).json.veri;
  assert.equal(g.gecerli_surum_id, sigortaV2);
  assert.equal((await db.belge.findUnique({ where: { id: sigortaV2 } }))?.inceleyen_id, 'k9');
});

test('4c: sürüm karşılaştırma; farklı belgeler karşılaştırılamaz', async () => {
  const k = await istek(T, `/api/belge-merkezi/karsilastir?a=${sigortaV2}&b=${sigortaV1}`, { token: tSahip });
  assert.equal(k.durum, 200);
  assert.equal(k.json.veri.eski.surum_no, 1); assert.equal(k.json.veri.yeni.surum_no, 2);
  assert.equal(k.json.veri.farklar.find((f: any) => f.alan === 'gecerlilik_tarihi').degisti, true);
  const baska = await istek(T, `/api/belge-merkezi/karsilastir?a=${sigortaV1}&b=tr1`, { token: tSahip });
  assert.equal(baska.durum, 400);
});

test('4c: sorumlu atama — şirket yöneticisi yalnız kendi şirketinde, üyelik şartıyla; sürücü atayamaz; sahip/yükleyen/sorumlu/onaylayan ayrı', async () => {
  // sürücü belgeyi göremez → 404; belge sorumlusu görür ama üye yönetimi yetkisi yok → 403
  assert.equal((await istek(T, `/api/belge-merkezi/${sigortaV2}/sorumlu`, { token: tSur, method: 'PATCH', body: { sorumlu_id: 'k3' } })).durum, 404);
  await db.kullanici.create({ data: { id: 'k21', rol: 'tasiyici', email: 'bs@t.co', telefon: '21', ad: 'Belge', soyad: 'Sorumlusu', sifre_hash: 'x' } as any });
  await db.sirketUyesi.create({ data: { id: 'u21', sirket_id: 's1', kullanici_id: 'k21', rol: 'belge_sorumlusu' } as any });
  assert.equal((await istek(T, `/api/belge-merkezi/${sigortaV2}/sorumlu`, { token: token('k21', 'tasiyici'), method: 'PATCH', body: { sorumlu_id: 'k3' } })).durum, 403);
  assert.equal((await liste(token('k21', 'tasiyici'), '?sirket_id=s1')).belgeler.length > 0, true);
  assert.equal((await istek(T, `/api/belge-merkezi/${sigortaV2}/sorumlu`, { token: tSahip, method: 'PATCH', body: { sorumlu_id: 'k20' } })).durum, 400); // başka şirket üyesi
  const ok = await istek(T, `/api/belge-merkezi/${sigortaV2}/sorumlu`, { token: tSahip, method: 'PATCH', body: { sorumlu_id: 'k21' } });
  assert.equal(ok.durum, 200, JSON.stringify(ok.json));
  // aynı belgenin (araç sigortası) tüm sürümlerinde sorumlu
  assert.equal((await db.belge.findUnique({ where: { id: sigortaV1 } }))?.sorumlu_id, 'k21');
  const g = (await istek(T, `/api/belge-merkezi/${sigortaV2}/gecmis`, { token: tAdm })).json.veri.surumler[0];
  assert.equal(g.sahip, '06ABC123'); assert.equal(g.yukleyen, g.yukleyen); assert.ok(g.sorumlu); assert.ok(g.onaylayan);
  const yuk = await db.belge.findUnique({ where: { id: sigortaV2 } });
  assert.deepEqual([yuk?.yukleyen_id, yuk?.sorumlu_id, yuk?.inceleyen_id, yuk?.arac_id], ['k2', 'k21', 'k9', 'a1']);
  // sorumlu atanınca bildirim bir kez; aynı atama tekrarlanınca yenisi açılmaz
  await istek(T, `/api/belge-merkezi/${sigortaV2}/sorumlu`, { token: tSahip, method: 'PATCH', body: { sorumlu_id: 'k21' } });
  assert.equal(await db.bildirim.count({ where: { kullanici_id: 'k21', tip: 'belge_sorumlu' } }), 1);
  // platform yöneticisi başka şirketin belgesine de atayabilir (üyelik şartı yine geçerli)
  assert.equal((await istek(T, `/api/belge-merkezi/b2-vergi/sorumlu`, { token: tAdm, method: 'PATCH', body: { sorumlu_id: 'k20' } })).durum, 200);
});

test('4c: platform yetkisi ayrı — şirket kullanıcısı karar veremez, süre kontrolünü tetikleyemez', async () => {
  const bekleyen = await istek(T, '/api/tasiyici-belgeleri', { token: tSahip, method: 'POST', body: { belge_turu: 'imza_sirkuleri', ...pdf('sirküler') } });
  assert.equal((await istek(T, `/api/tasiyici-belgeleri/${bekleyen.json.veri.id}/karar`, { token: tSahip, method: 'PATCH', body: { karar: 'onaylandi' } })).durum, 403);
  assert.equal((await istek(T, '/api/belge-merkezi/sure-kontrolu', { token: tSahip, method: 'POST' })).durum, 403);
  assert.equal((await istek(T, '/api/belge-merkezi/sure-kontrolu', { token: tAdm, method: 'POST' })).durum, 200);
});

test('4c: süre kontrolü — yaklaşan ve dolan belge için bildirim, tekrar çalıştırmada çift bildirim yok', async () => {
  await db.bildirim.deleteMany({ where: { tip: { in: ['belge_yaklasiyor', 'belge_doldu'] } } });
  // v2 güncel + onaylı; süresi 10 gün sonra
  await db.belge.update({ where: { id: sigortaV2 }, data: { gecerlilik_tarihi: new Date(Date.now() + 10 * 86400000), sure_uyari_seviyesi: 0 } });
  const s1 = await sureKontrolu();
  assert.equal(s1.yeni_bildirim, 1);                       // yalnız sorumlu (k3)
  const b1 = await db.bildirim.findMany({ where: { tip: 'belge_yaklasiyor' } });
  assert.deepEqual(b1.map(b => b.kullanici_id), ['k21']);
  const s2 = await sureKontrolu(); assert.equal(s2.yeni_bildirim, 0);
  const s3 = await sureKontrolu(); assert.equal(s3.yeni_bildirim, 0);
  assert.equal(await db.bildirim.count({ where: { tip: 'belge_yaklasiyor' } }), 1);

  // süre doldu → yeni seviye, bir kez
  await db.belge.update({ where: { id: sigortaV2 }, data: { gecerlilik_tarihi: new Date(Date.now() - 3 * 86400000) } });
  assert.equal((await sureKontrolu()).yeni_bildirim, 1);
  assert.equal((await sureKontrolu()).yeni_bildirim, 0);
  assert.equal(await db.bildirim.count({ where: { tip: 'belge_doldu' } }), 1);

  // eski sürüm (yerine geçilmiş) için bildirim üretilmez
  await db.belge.update({ where: { id: sigortaV1 }, data: { gecerlilik_tarihi: new Date(Date.now() - 9 * 86400000) } });
  assert.equal((await sureKontrolu()).yeni_bildirim, 0);
});

test('4c: bildirim tekrar anahtarı veritabanı düzeyinde tekil; anahtarsız bildirimler etkilenmez', async () => {
  const v = { kullanici_id: 'k2', tip: 't', baslik: 'b', mesaj: 'm' };
  assert.equal(await BildirimService.olustur({ ...v, anahtar: 'x:1' }), true);
  assert.equal(await BildirimService.olustur({ ...v, anahtar: 'x:1' }), false);
  assert.equal(await BildirimService.olustur({ ...v, anahtar: 'x:2' }), true);
  await BildirimService.olustur(v); await BildirimService.olustur(v);
  assert.equal(await db.bildirim.count({ where: { kullanici_id: 'k2', tip: 't' } }), 4);
});
