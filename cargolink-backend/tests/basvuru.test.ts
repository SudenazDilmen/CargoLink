import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, createDecipheriv } from 'node:crypto';
import { basvuruHazirla } from '../src/services/basvuru.js';

const arac={plaka:'42AA123',tur:'Tir',sahiplik:'ozmal',aracBarkod:'BARCODE-ARAC'};
const tek={kapsam:'yurtici',tip:'bireysel',faaliyet:'genel',kisiBarkod:'TEST-DRIVER',faaliyetBarkod:'TEST-FAALIYET',araclar:[arac]};
const key=randomBytes(32);
process.env.BASVURU_ANAHTARI=key.toString('hex');

test('tam beyan doğrulama sayılmaz, ek alanlar saklanmaz',()=>{
  const b=basvuruHazirla({...tek,durum:'dogrulandi',aktif:true,saglik:'sensitive'},'test');
  assert.equal(b.durum,'erisim_yok');
  assert.equal(b.dogrulamaTarihi,null);
  assert.ok(!JSON.stringify(b).includes('BARCODE'));
  const buf=Buffer.from(b.ozelVeri,'base64');
  const d=createDecipheriv('aes-256-gcm',key,buf.subarray(0,12));
  d.setAAD(Buffer.from('test'));
  d.setAuthTag(buf.subarray(12,28));
  const veri=JSON.parse(Buffer.concat([d.update(buf.subarray(28)),d.final()]).toString());
  assert.equal(veri.araclar[0].aracBarkod,arac.aracBarkod);
  assert.ok(!('saglik' in veri || 'durum' in veri || 'aktif' in veri));
});
test('faaliyet, temsil ve kiralık araç eksikleri ayrı hesaplanır',()=>{
  const b=basvuruHazirla({...tek,tip:'sirket',unvan:'Test',faaliyet:'ev',kisiBarkod:'',faaliyetBarkod:'',
    araclar:[arac,{...arac,plaka:'42AA124',sahiplik:'kiralik'}]},'test');
  assert.equal(b.durum,'eksik_belge');
  assert.equal(b.eksikler.length,3);
  assert.match(b.eksikler.join(' '),/temsil.*Ev ve büro.*2. araç/);
});
test('yurt dışı, yinelenen araç, bireysel filo ve kiralık araç reddedilir',()=>{
  for(const veri of [null,{...tek,kapsam:'uluslararasi'},{...tek,araclar:[arac,{...arac,plaka:'42AA124'}]},
    {...tek,tip:'sirket',unvan:'Test',araclar:[arac,arac]},{...tek,araclar:[{...arac,sahiplik:'kiralik'}]}])
    assert.throws(()=>basvuruHazirla(veri,'test'));
});
test('anahtar yokken açık metin kayda düşmez',()=>{
  delete process.env.BASVURU_ANAHTARI;
  try {assert.throws(()=>basvuruHazirla(tek,'test'),/kaydedilmedi/)}
  finally {process.env.BASVURU_ANAHTARI=key.toString('hex')}
});
