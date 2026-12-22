import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, istek } from './yardimci.js';

// Aşama 6b: iş iptali ve (simüle) emanet iadesi. Kimlikler "n" ile başlar.
let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const isv = (id: string) => token(id, 'isveren');
const kul = (id: string, rol: string) => db.kullanici.create({ data: { id, rol, email: `${id}@t.co`, telefon: id, ad: id, soyad: 'Test', sifre_hash: 'x' } as any });
const iptalEt = (ilan: string, tok: string, body: any) => istek(T, `/api/iptal/ilan/${ilan}`, { token: tok, method: 'POST', body });
const bildirim = (k: string) => db.bildirim.count({ where: { kullanici_id: k, tip: 'iptal' } });

async function is(no: number, asama: string, odemeTutar: number | null) {
  const ilan = `ni${no}`, teklif = `nt${no}`, tasima = `nts${no}`;
  await db.ilan.create({ data: { id: ilan, isveren_id: 'nis', baslik: `Is ${no}`, aciklama: 'a', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 5,
    yukleme_tarihi: new Date(), teslim_tarihi: new Date(Date.now() + 86400000), durum: 'eslesme', tasima_durumu: 'yukleme_bekleniyor' } as any });
  await db.teklif.create({ data: { id: teklif, ilan_id: ilan, sirket_id: 'na', tasiyici_id: 'n1', arac_id: 'naA', surucu_id: 'n3', teklif_fiyat: odemeTutar ?? 1000, tahmini_sure: '1', mesaj: 'x', durum: 'kabul_edildi' } as any });
  await db.tasima.create({ data: { id: tasima, ilan_id: ilan, teklif_id: teklif, sirket_id: 'na', durum: asama } as any });
  await db.tasimaAtamasi.create({ data: { tasima_id: tasima, arac_id: 'naA', surucu_id: 'n3', atayan_id: 'n1' } as any });
  if (odemeTutar !== null) await db.odeme.create({ data: { ilan_id: ilan, teklif_id: teklif, isveren_id: 'nis', tasiyici_id: 'n1', sirket_id: 'na', tutar: odemeTutar } as any });
}

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  for (const id of ['n1', 'n2', 'n3']) await kul(id, 'tasiyici');
  for (const id of ['nis', 'nis2']) await kul(id, 'isveren');
  await db.sirket.create({ data: { id: 'na', tur: 'kurumsal', unvan: 'N Lojistik' } as any });
  const uye = (id: string, k: string, rol: string) => db.sirketUyesi.create({ data: { id, sirket_id: 'na', kullanici_id: k, rol } as any });
  await uye('nu1', 'n1', 'sahip'); await uye('nu2', 'n2', 'operasyon'); await uye('nu3', 'n3', 'surucu');
  await db.arac.create({ data: { id: 'naA', sirket_id: 'na', plaka: '34NA001', arac_turu: 'Tir', kapasite_ton: 20, onaylandi: true } as any });
  await is(1, 'yukleme_bekleniyor', 1000);
  await is(2, 'yolda', 2000);
  await is(3, 'yolda', null);
  await is(4, 'yolda', 800);
  await is(5, 'teslim_edildi', 500);
});
after(async () => { srv.close(); await db.$disconnect(); });

test('6b: taşıma başlamadan doğrudan iptal — emanet tam iade, atama kapanır, taraflara bildirim', async () => {
  const d = await istek(T, '/api/iptal/ilan/ni1', { token: isv('nis') });
  assert.equal(d.json.veri.yol, 'dogrudan');
  assert.equal(d.json.veri.emanette_tutar, 1000);
  assert.equal((await iptalEt('ni1', isv('nis'), { neden: 'x' })).durum, 400);                    // neden çok kısa
  const r = await iptalEt('ni1', isv('nis'), { neden: 'Yük hazır değil' });
  assert.equal(r.durum, 200, JSON.stringify(r.json));
  assert.equal((await db.ilan.findUnique({ where: { id: 'ni1' } }))?.durum, 'iptal');
  const o = await db.odeme.findUnique({ where: { ilan_id: 'ni1' } });
  assert.deepEqual([o?.durum, Number(o?.iade_tutari), !!o?.iade_tarihi], ['iade_edildi', 1000, true]);
  assert.ok((await db.tasima.findUnique({ where: { id: 'nts1' } }))?.iptal_tarihi);
  assert.equal(await db.tasimaAtamasi.count({ where: { tasima_id: 'nts1', bitis: null } }), 0);
  assert.equal(await bildirim('nis'), 1); assert.equal(await bildirim('n1'), 1); assert.equal(await bildirim('n2'), 1);
  assert.equal(await bildirim('n3'), 0);   // sürücüye iptal para bilgisi içerdiği için gitmez
  assert.equal((await iptalEt('ni1', isv('nis'), { neden: 'Tekrar iptal' })).durum, 400);        // artık eşleşmiş iş değil
});

test('6b: taşıma başladıktan sonra iptal karşı tarafın onayını ister; iade tutarı açıkça girilir', async () => {
  assert.equal((await iptalEt('ni2', isv('nis'), { neden: 'Plan değişti' })).durum, 400);                      // iade tutarı yok
  assert.equal((await iptalEt('ni2', isv('nis'), { neden: 'Plan değişti', iade_tutari: 2500 })).durum, 400);   // emanetten büyük
  const r = await iptalEt('ni2', isv('nis'), { neden: 'Plan değişti', iade_tutari: 500 });
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  assert.equal((await db.ilan.findUnique({ where: { id: 'ni2' } }))?.durum, 'eslesme');                        // henüz iptal yok
  assert.equal((await iptalEt('ni2', isv('nis'), { neden: 'Tekrar', iade_tutari: 0 })).durum, 409);            // ikinci bekleyen talep olmaz
  const talepId = r.json.veri.talep_id;
  const yanit = (k: string, body: any) => istek(T, `/api/iptal/talep/${talepId}/yanit`, { token: k, method: 'PATCH', body });
  assert.equal((await yanit(isv('nis'), { karar: 'onayla' })).durum, 403);        // talep eden kendi talebini onaylayamaz
  assert.equal((await yanit(isv('nis2'), { karar: 'onayla' })).durum, 403);       // ilgisiz işveren
  assert.equal((await yanit(t('n2'), { karar: 'onayla' })).durum, 403);           // operasyon: para yetkisi yok
  assert.equal((await yanit(t('n3'), { karar: 'onayla' })).durum, 403);           // sürücü
  const durum = (await istek(T, '/api/iptal/ilan/ni2', { token: t('n1') })).json.veri;
  assert.equal(durum.bekleyen.yanitlayabilir, true); assert.equal(durum.bekleyen.iade_tutari, 500);
  assert.equal((await yanit(t('n1'), { karar: 'belki' })).durum, 400);
  const ok = await yanit(t('n1'), { karar: 'onayla' });
  assert.equal(ok.durum, 200, JSON.stringify(ok.json));
  assert.equal((await db.ilan.findUnique({ where: { id: 'ni2' } }))?.durum, 'iptal');
  const o = await db.odeme.findUnique({ where: { ilan_id: 'ni2' } });
  assert.deepEqual([o?.durum, Number(o?.iade_tutari), !!o?.serbest_tarihi], ['kismi_iade', 500, true]);
  assert.equal((await yanit(t('n1'), { karar: 'onayla' })).durum, 409);           // çift onay
});

test('6b: reddedilen talep işi devam ettirir; talep eden geri çekebilir', async () => {
  const r = await iptalEt('ni3', t('n1'), { neden: 'Araç arızalandı' });              // emanet yok → iade tutarı gerekmez
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  assert.equal((await db.iptalTalebi.findUnique({ where: { id: r.json.veri.talep_id } }))?.iade_tutari, null);
  assert.equal((await istek(T, `/api/iptal/talep/${r.json.veri.talep_id}/yanit`, { token: isv('nis'), method: 'PATCH', body: { karar: 'reddet', not: 'Devam edin' } })).durum, 200);
  assert.equal((await db.ilan.findUnique({ where: { id: 'ni3' } }))?.durum, 'eslesme');
  assert.equal(await bildirim('n1') >= 2, true);   // ni1 iptali + ret bildirimi
  const r2 = await iptalEt('ni3', isv('nis'), { neden: 'Gecikti, vazgeçtik' });
  assert.equal(r2.durum, 201);
  assert.equal((await istek(T, `/api/iptal/talep/${r2.json.veri.talep_id}`, { token: t('n1'), method: 'DELETE' })).durum, 403);   // karşı taraf geri çekemez
  assert.equal((await istek(T, `/api/iptal/talep/${r2.json.veri.talep_id}`, { token: isv('nis'), method: 'DELETE' })).durum, 200);
  assert.equal((await db.iptalTalebi.findUnique({ where: { id: r2.json.veri.talep_id } }))?.durum, 'geri_cekildi');
});

test('6b: taşıyıcı iptalinde iade her zaman tamdır (iptal eden taraf para tutamaz)', async () => {
  const r = await iptalEt('ni4', t('n1'), { neden: 'Araç kullanılamıyor', iade_tutari: 0 });
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  assert.equal(Number((await db.iptalTalebi.findUnique({ where: { id: r.json.veri.talep_id } }))?.iade_tutari), 800);
  assert.equal((await istek(T, `/api/iptal/talep/${r.json.veri.talep_id}/yanit`, { token: isv('nis'), method: 'PATCH', body: { karar: 'onayla' } })).durum, 200);
  const o = await db.odeme.findUnique({ where: { ilan_id: 'ni4' } });
  assert.deepEqual([o?.durum, Number(o?.iade_tutari)], ['iade_edildi', 800]);
});

test('6b: teslim edilen iş ve ilgisiz kişiler iptal edemez', async () => {
  assert.equal((await iptalEt('ni5', isv('nis'), { neden: 'Teslimden sonra', iade_tutari: 0 })).durum, 400);
  assert.equal((await iptalEt('ni5', isv('nis2'), { neden: 'Başkasının işi' })).durum, 403);
  assert.equal((await iptalEt('ni5', t('n3'), { neden: 'Sürücü iptal edemez' })).durum, 403);
  assert.equal((await istek(T, '/api/iptal/ilan/ni5', { token: t('n2') })).durum, 403);    // operasyon iptal ekranını/para bilgisini görmez
  assert.equal((await db.odeme.findUnique({ where: { ilan_id: 'ni5' } }))?.durum, 'emanette');
});
