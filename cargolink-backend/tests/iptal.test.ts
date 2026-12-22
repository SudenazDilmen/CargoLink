import test from 'node:test';
import assert from 'node:assert/strict';
import { iadeTutariBelirle, iptalYolu, nedenDogrula, odemeSonucu } from '../src/utils/iptalKurali.js';

test('iptal yolu aşamaya bağlıdır: başlamadıysa doğrudan, başladıysa onaylı, teslimden sonra yok', () => {
  assert.equal(iptalYolu('yukleme_bekleniyor'), 'dogrudan');
  for (const a of ['yukleniyor', 'tasima_basladi', 'yolda', 'teslimat_noktasinda'] as const) assert.equal(iptalYolu(a), 'onayli', a);
  assert.equal(iptalYolu('teslim_edildi'), 'yok');
});

test('iade tutarı: emanet yoksa null; taşıyıcı iptalinde her zaman tam; işverende açıkça girilmeli ve sınırlı', () => {
  const t = (taraf: 'isveren' | 'tasiyici', girilen: unknown, durum: any = 'emanette') => iadeTutariBelirle({ odemeDurumu: durum, tutar: 1000, taraf, girilen });
  assert.equal(t('isveren', 5, null), null);
  assert.equal(t('isveren', 5, 'serbest_birakildi'), null);
  assert.equal(t('tasiyici', 0), 1000);                 // taşıyıcı ne yazarsa yazsın tam iade
  assert.equal(t('isveren', 250.505), 250.51);
  assert.equal(t('isveren', 0), 0);
  assert.equal(t('isveren', '1000'), 1000);
  assert.throws(() => t('isveren', undefined));
  assert.throws(() => t('isveren', ''));
  assert.throws(() => t('isveren', -1));
  assert.throws(() => t('isveren', 1000.01));
  assert.throws(() => t('isveren', 'abc'));
});

test('emanet sonucu: tam iade, kısmi iade, iade yok (taşıyıcıya)', () => {
  assert.deepEqual(odemeSonucu(1000, 1000), { durum: 'iade_edildi', iade_tutari: 1000, tasiyiciya: 0 });
  assert.deepEqual(odemeSonucu(1000, null), { durum: 'iade_edildi', iade_tutari: 1000, tasiyiciya: 0 });
  assert.deepEqual(odemeSonucu(1000, 0), { durum: 'serbest_birakildi', iade_tutari: 0, tasiyiciya: 1000 });
  assert.deepEqual(odemeSonucu(1000, 300.25), { durum: 'kismi_iade', iade_tutari: 300.25, tasiyiciya: 699.75 });
});

test('iptal nedeni: en az 5, en çok 500 karakter', () => {
  assert.equal(nedenDogrula('  Araç arızalandı '), 'Araç arızalandı');
  assert.throws(() => nedenDogrula('abc'));
  assert.throws(() => nedenDogrula(undefined));
  assert.throws(() => nedenDogrula('x'.repeat(501)));
});
