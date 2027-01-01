import test from 'node:test';
import assert from 'node:assert/strict';
import { testGecisi } from '../src/services/testHavuzu.js';

const kim={id:'sahip',rol:'isveren'};
const g={id:'1',isveren:kim.id,durum:'anlasma',bas:'2020-01-01',testHavuzTarihi:null,testAktarimTarihi:null,
  fiyatlar:[{rol:'tasiyici',fiyat:1200},{rol:'isveren',fiyat:999.75}]};
const baslat={islem:'test_baslat',deger:5} as const;
const teslim={islem:'teslim',deger:true} as const;
const tarih=new Date('2021-02-01');
const havuz={...g,testHavuzTarihi:tarih};
const bitti={...havuz,durum:'teslim',testAktarimTarihi:tarih};

test('simülasyonda yalnız ilgili işveren işlem yapabilir',()=>{
  for(const yetkisiz of [{...kim,id:'baskasi'},{...kim,rol:'tasiyici'}]){
    assert.throws(()=>testGecisi(g,yetkisiz,baslat),/yük sahibi/);
    assert.throws(()=>testGecisi(havuz,yetkisiz,teslim),/yük sahibi/);
  }
});
test('test tutarı yalnız kabul edilen son fiyattan alınır',()=>{
  assert.deepEqual(testGecisi(g,kim,baslat,tarih),{testTutar:999.75,testHavuzTarihi:tarih});
  for(const durum of ['acik','kapali','teslim']) assert.throws(()=>testGecisi({...g,durum},kim,baslat));
  for(const fiyat of [0,-1,1.001,'10',null]) assert.throws(()=>testGecisi({...g,fiyatlar:[{fiyat}]},kim,baslat));
  assert.throws(()=>testGecisi({...g,fiyatlar:[]},kim,baslat));
});
test('teslim ve test aktarımı tek geçiştir, açık onay ve geçerli tarih gerekir',()=>{
  assert.deepEqual(testGecisi(havuz,kim,teslim,tarih),{durum:'teslim',testAktarimTarihi:tarih});
  assert.throws(()=>testGecisi(havuz,kim,{islem:'teslim'}));
  assert.throws(()=>testGecisi({...havuz,bas:'2022-01-01'},kim,teslim,tarih));
  assert.throws(()=>testGecisi(g,kim,teslim));
  assert.deepEqual(testGecisi(g,kim,{islem:'teslim'}),{durum:'teslim'});
});
test('tekrarlar zamanı değiştirmez ve tamamlanan iş için yeni havuz açmaz',()=>{
  assert.equal(testGecisi(havuz,kim,baslat),null);
  assert.equal(testGecisi(bitti,kim,teslim),null);
  assert.equal(testGecisi(bitti,kim,baslat),null);
  assert.equal(testGecisi({...g,durum:'teslim'},kim,teslim),null);
});
