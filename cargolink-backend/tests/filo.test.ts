import test from 'node:test';
import assert from 'node:assert/strict';
import { uygunGun } from '../src/services/filo.js';

test('kayıt yalnız işveren ve taşıyıcı rollerine açık', async ()=>{
  process.env.JWT_SECRET ||= 'local-test-only-secret';
  const {AuthService}=await import('../src/services/authService.js');
  for(const rol of ['admin','Admin',null,undefined,42,{},['isveren'],'tasiyici ']){
    await assert.rejects(AuthService.registerUser({rol,ad:'',soyad:'',email:'',sifre:'',telefon:''}),/Geçersiz rol/);
  }
});
const arac={sehir:'Bursa',konumTarihi:new Date('2028-02-01')};
const q={cikis:'İzmir',varis:'Konya',bas:'2028-02-06',son:'2028-02-09'};
const is={cikis:'Bursa',varis:'İzmir',bas:'2028-02-05',son:'2028-02-07'};
test('çıkış ili ve teslimatla dönüş eşleşir',()=>{
  assert.equal(uygunGun(arac,q,[]),null);
  assert.equal(uygunGun({...arac,sehir:'İzmir'},q,[]),q.bas);
  assert.equal(uygunGun(arac,q,[is]),is.son);
  assert.equal(uygunGun(arac,q,[{...is,son:q.son}]),q.son);
});
test('geç teslim ve başka ile giden araç elenir',()=>{
  assert.equal(uygunGun(arac,q,[{...is,son:'2028-02-10'}]),null);
  assert.equal(uygunGun(arac,q,[is,{...q,varis:'Bursa',bas:is.son}]),null);
});
