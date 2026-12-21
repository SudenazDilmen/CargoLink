import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gecerlilikDurumu, sureSeviyesi, gecerlilikAraligi } from '../src/utils/belgeSure.js';
import { surumFarki, gecerliSurum } from '../src/utils/belgeSurumKurali.js';
import { listeFiltresi } from '../src/utils/belgeListeFiltre.js';
import { belgeTurleri, belgeTuruKaynaginiDegistir, kodKaynagi } from '../src/config/belgeTurleri.js';

const GUN = 86_400_000;
const simdi = Date.UTC(2026, 5, 1, 12);

test('geçerlilik durumu: geçerli / yaklaşıyor / dolmuş / süresiz', () => {
  assert.equal(gecerlilikDurumu(null, simdi), null);
  assert.equal(gecerlilikDurumu(new Date(simdi + 90 * GUN), simdi), 'gecerli');
  assert.equal(gecerlilikDurumu(new Date(simdi + 10 * GUN), simdi), 'yaklasiyor');
  assert.equal(gecerlilikDurumu(new Date(simdi - 5 * GUN), simdi), 'dolmus');
});

test('süre seviyesi bildirim kademesini verir', () => {
  assert.equal(sureSeviyesi(new Date(simdi + 90 * GUN), simdi), 0);
  assert.equal(sureSeviyesi(new Date(simdi + 5 * GUN), simdi), 1);
  assert.equal(sureSeviyesi(new Date(simdi - 2 * GUN), simdi), 2);
});

test('geçerlilik aralığı sınırları: dolmuş ve yaklaşan birbirinden ayrık', () => {
  const dolmus = gecerlilikAraligi('dolmus', simdi) as any;
  const yak = gecerlilikAraligi('yaklasiyor', simdi) as any;
  const gec = gecerlilikAraligi('gecerli', simdi) as any;
  assert.ok(dolmus.lt <= yak.gte);
  assert.ok(yak.lt <= gec.gte);
  assert.equal(gecerlilikAraligi('suresiz', simdi), 'suresiz');
  assert.equal(gecerlilikAraligi('bilinmeyen', simdi), null);
});

test('liste filtresi: bilinmeyen değerler yok sayılır, sayfalama sınırlanır, varsayılan yalnız güncel sürüm', () => {
  const turler = ['arac_ruhsati', 'fatura'];
  const f = listeFiltresi({ kapsam: 'arac', tur: 'arac_ruhsati', durum: 'onaylandi', limit: '9999', sayfa: '-3' }, turler, simdi);
  assert.deepEqual(f.where, { kapsam: 'arac', belge_turu: 'arac_ruhsati', durum: 'onaylandi', guncel_surum: true });
  assert.equal(f.limit, 100); assert.equal(f.sayfa, 1);
  const k = listeFiltresi({ kapsam: "x'; DROP", tur: 'yok', durum: 'hack', gecerlilik: 'x', tum_surumler: '1' }, turler, simdi);
  assert.deepEqual(k.where, {});
});

test('liste filtresi: süresiz belge filtresi tarih null ister', () => {
  assert.equal(listeFiltresi({ gecerlilik: 'suresiz' }, [], simdi).where.gecerlilik_tarihi, null);
});

const s = (o: any) => ({ id: 'x', surum_no: 1, durum: 'beklemede', dosya_adi: 'a.pdf', boyut: 2048, gecerlilik_tarihi: null, yuklenme_tarihi: new Date(simdi), ...o });

test('sürüm farkı: değişen alanlar işaretlenir, aynı hash fark edilir', () => {
  const f = surumFarki(s({ dosya_hash: 'h1', gecerlilik_tarihi: new Date(simdi) }), s({ id: 'y', surum_no: 2, dosya_hash: 'h1', gecerlilik_tarihi: new Date(simdi + 400 * GUN), durum: 'onaylandi' }));
  const al = (a: string) => f.find(x => x.alan === a)!;
  assert.equal(al('surum_no').degisti, true);
  assert.equal(al('gecerlilik_tarihi').degisti, true);
  assert.match(al('ayni_dosya').sonra, /AYNI/);
  assert.equal(al('dosya_adi').degisti, false);
});

test('geçerli sürüm: yerine geçilmiş ve onaysız sürümler sayılmaz; yeni sürüm onayı devralmaz', () => {
  const v1 = s({ id: 'v1', surum_no: 1, durum: 'onaylandi' });
  const v2 = s({ id: 'v2', surum_no: 2, durum: 'beklemede' });       // yeni yüklenen: onay aktarılmaz
  assert.equal(gecerliSurum([v1, v2])?.id, 'v1');                    // v2 onaylanana kadar v1 geçerli
  const v2o = { ...v2, durum: 'onaylandi' }; const v1y = { ...v1, yerine_gecen_id: 'v2' };
  assert.equal(gecerliSurum([v1y, v2o])?.id, 'v2');
  assert.equal(gecerliSurum([s({ durum: 'reddedildi' })]), null);
});

test('belge türü kaynağı değiştirilebilir (ileride veritabanı kaynağı)', () => {
  assert.equal(belgeTurleri().etiket('arac_ruhsati'), 'Araç ruhsatı');
  belgeTuruKaynaginiDegistir({ ...kodKaynagi, etiket: () => 'özel', sureTakipli: () => false });
  assert.equal(belgeTurleri().etiket('fatura'), 'özel');
  belgeTuruKaynaginiDegistir(kodKaynagi);
  assert.equal(belgeTurleri().sureTakipli('trafik_sigortasi'), true);
  assert.equal(belgeTurleri().sureTakipli('fatura'), false);
});
