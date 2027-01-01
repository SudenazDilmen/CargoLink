import test from 'node:test';
import assert from 'node:assert/strict';
import { yukFotografi } from '../src/services/yukFotografi.js';

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
test('fotoğraf isteğe bağlı ve PNG verisi korunuyor',()=>{
  assert.equal(yukFotografi(undefined),null);
  assert.equal(yukFotografi(null),null);
  assert.equal(yukFotografi(png),png);
});
test('yük fotoğrafı biçimi, dosya imzası ve boyutu doğrulanıyor',()=>{
  for(const deger of [42,{},png.replace('png','jpeg'),'data:application/pdf;base64,JVBERg==',
    'data:image/webp;base64,YWJj','data:image/png;base64,'+'A'.repeat(4194308)]){
    assert.throws(()=>yukFotografi(deger),/3 MB/);
  }
});
