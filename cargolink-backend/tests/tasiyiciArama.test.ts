import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adayDegerlendir, aramaSirala, type AdayGirdisi, type AramaFiltresi } from '../src/utils/tasiyiciAramaKurali.js';
import { sehirBul } from '../src/utils/sehirler.js';

const f = (cikis: string, varis: string, tarih: string, yaricapKm = 300): AramaFiltresi => ({ cikis: sehirBul(cikis)!, varis: sehirBul(varis)!, tarih: new Date(tarih + 'T00:00:00.000Z'), yaricapKm });
const aday = (o: Partial<AdayGirdisi> = {}): AdayGirdisi => ({ aracSayisi: 1, isler: [], konumlar: [], tabanSehir: null, ...o });
const is = (durum: 'eslesme' | 'tamamlandi', cikis: string, varis: string, teslim: string) => ({ durum, cikis_sehri: cikis, varis_sehri: varis, teslim_tarihi: new Date(teslim + 'T00:00:00.000Z') });

test('arama: gidiş gününde hâlâ yolda olan tek araçlı taşıyıcı elenir', () => {
  const a = aday({ isler: [is('eslesme', 'Konya', 'Ankara', '2027-01-12')] });
  assert.equal(adayDegerlendir(a, f('Ankara', 'İzmir', '2027-01-11')), null);
});

test('arama: işi gidiş gününe kadar biten taşıyıcı müsait sayılır (aynı gün dahil)', () => {
  const a = aday({ isler: [is('eslesme', 'Konya', 'Ankara', '2027-01-11')] });
  assert.ok(adayDegerlendir(a, f('Ankara', 'İzmir', '2027-01-11')));
});

test('arama: boş dönüş = devam eden iş çıkış ilinde bitiyor', () => {
  const d = adayDegerlendir(aday({ isler: [is('eslesme', 'Konya', 'Ankara', '2027-01-10')] }), f('Ankara', 'İzmir', '2027-01-11'))!;
  assert.equal(d.bos_donus, true); assert.equal(d.eve_donus, false);
  assert.equal(d.konum?.sehir, 'Ankara'); assert.equal(d.konum?.km, 0); assert.equal(d.konum?.kaynak, 'devam_eden_is');
  assert.match(d.sebepler[0], /Boş dönüş/);
});

test('arama: boş dönüş yapan işin çıkışı işverenin varış iliyse "eve dönüş"', () => {
  const d = adayDegerlendir(aday({ isler: [is('eslesme', 'İzmir', 'Ankara', '2027-01-10')] }), f('Ankara', 'İzmir', '2027-01-11'))!;
  assert.equal(d.bos_donus, true); assert.equal(d.eve_donus, true);
});

test('arama: iş çıkış ilinde bitmiyorsa boş dönüş değildir; il adı yazımı (Izmir/İzmir) fark etmez', () => {
  const d = adayDegerlendir(aday({ isler: [is('eslesme', 'Konya', 'Eskişehir', '2027-01-10')] }), f('Ankara', 'Izmir', '2027-01-11'))!;
  assert.equal(d.bos_donus, false);
  assert.equal(d.konum?.sehir, 'Eskişehir');
});

test('arama: çok uzaktaki taşıyıcı yarıçapla elenir, boş dönüş ise yarıçap dışında da kalır', () => {
  assert.equal(adayDegerlendir(aday({ tabanSehir: 'İstanbul' }), f('Konya', 'Ankara', '2027-01-11', 300)), null);
  assert.ok(adayDegerlendir(aday({ tabanSehir: 'İstanbul' }), f('Konya', 'Ankara', '2027-01-11', 2000)));
  const d = adayDegerlendir(aday({ isler: [is('eslesme', 'Van', 'Konya', '2027-01-10')], tabanSehir: 'İstanbul' }), f('Konya', 'Ankara', '2027-01-11', 50))!;
  assert.equal(d.bos_donus, true);
});

test('arama: konumu hiç bilinmeyen taşıyıcı elenmez, konumsuz olarak listelenir', () => {
  const d = adayDegerlendir(aday(), f('Konya', 'Ankara', '2027-01-11'))!;
  assert.equal(d.konum, null); assert.match(d.sebepler[0], /Konum bilgisi yok/);
});

test('arama: tek araçta biten iş konumdan önceliklidir; taze araç konumu son işten önceliklidir', () => {
  const konyaKonum = [{ enlem: 37.87, boylam: 32.48 }];
  const a = aday({ konumlar: konyaKonum, isler: [is('eslesme', 'Konya', 'Ankara', '2027-01-10')] });
  assert.equal(adayDegerlendir(a, f('Konya', 'İzmir', '2027-01-11', 2000))!.konum?.sehir, 'Ankara');
  const b = aday({ konumlar: konyaKonum, isler: [is('tamamlandi', 'Adana', 'Mersin', '2026-12-01')] });
  const d = adayDegerlendir(b, f('Konya', 'İzmir', '2027-01-11'))!;
  assert.equal(d.konum?.kaynak, 'arac_konumu'); assert.equal(d.konum?.km, 0);
});

test('arama: çok araçlı şirket — bir araç yoldaysa diğeri müsait; hepsi doluysa elenir', () => {
  const yolda = is('eslesme', 'Konya', 'Ankara', '2027-01-20');
  const d = adayDegerlendir(aday({ aracSayisi: 2, isler: [yolda], tabanSehir: 'Konya' }), f('Konya', 'İzmir', '2027-01-11'))!;
  assert.equal(d.musait_arac, 1);
  assert.equal(adayDegerlendir(aday({ aracSayisi: 1, isler: [yolda] }), f('Konya', 'İzmir', '2027-01-11')), null);
  assert.equal(adayDegerlendir(aday({ aracSayisi: 2, isler: [yolda, is('eslesme', 'Adana', 'Mersin', '2027-01-15')] }), f('Konya', 'İzmir', '2027-01-11')), null);
});

test('arama: çok araçlı şirkette en yakın aday konum seçilir', () => {
  const a = aday({ aracSayisi: 3, tabanSehir: 'İstanbul', isler: [is('tamamlandi', 'Bursa', 'Eskişehir', '2026-12-20')] });
  assert.equal(adayDegerlendir(a, f('Ankara', 'İzmir', '2027-01-11', 2000))!.konum?.sehir, 'Eskişehir');
});

test('arama: aynı güzergâhta tamamlanan iş sayılır', () => {
  const a = aday({ isler: [is('tamamlandi', 'Ankara', 'İzmir', '2026-11-01'), is('tamamlandi', 'Ankara', 'İzmir', '2026-10-01'), is('tamamlandi', 'Konya', 'İzmir', '2026-09-01')] });
  assert.equal(adayDegerlendir(a, f('Ankara', 'İzmir', '2027-01-11', 2000))!.rota_is_sayisi, 2);
});

test('arama: sıralama eve dönüş > boş dönüş > yakın > konumsuz; eşitlikte puan', () => {
  const mk = (ad: string, o: Partial<AdayGirdisi>, puan = 3) => ({ ad, puan, degerlendirme: adayDegerlendir(aday(o), f('Ankara', 'İzmir', '2027-01-11', 2000))! });
  const liste = aramaSirala([
    mk('konumsuz', {}),
    mk('uzak', { tabanSehir: 'Adana' }),
    mk('yakin', { tabanSehir: 'Eskişehir' }),
    mk('bos', { isler: [is('eslesme', 'Konya', 'Ankara', '2027-01-10')] }),
    mk('eve', { isler: [is('eslesme', 'İzmir', 'Ankara', '2027-01-10')] }),
  ]);
  assert.deepEqual(liste.map(x => x.ad), ['eve', 'bos', 'yakin', 'uzak', 'konumsuz']);
  const esit = aramaSirala([mk('dusuk', { tabanSehir: 'Ankara' }, 2), mk('yuksek', { tabanSehir: 'Ankara' }, 5)]);
  assert.deepEqual(esit.map(x => x.ad), ['yuksek', 'dusuk']);
});
