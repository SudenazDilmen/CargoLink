// Yerel PostgreSQL servis testi. Kullanıcı veya doğrulama kaydı oluşturmaz.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import db from '../src/config/db.ts';
import { testKaydet, testKilidi } from '../src/services/testHavuzu.ts';
import { tasimaGecmisi } from '../src/services/tasimaGecmisi.ts';

const url=new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');
assert.equal(url.pathname,'/cargolink_db');
const id=randomUUID(), kim={id:randomUUID(),rol:'isveren'}, tasiyici=randomUUID();
const where={id,isveren:kim.id,tasiyici};
const oku=()=>db.gorusme.findUniqueOrThrow({where});
async function uygula(komut){
  return db.$transaction(async tx=>{
    await testKilidi(tx,id,kim);
    const g=await tx.gorusme.findUniqueOrThrow({where});
    await testKaydet(tx,g,kim,komut);
  },{isolationLevel:'ReadCommitted'});
}
try {
  await db.gorusme.create({data:{...where,plaka:'TEST',cikis:'Bursa',varis:'Konya',tur:'Tir',ton:3,
    bas:'2020-01-01',son:'2020-01-02',yuk:'Test',durum:'anlasma',
    fiyatlar:[{rol:'tasiyici',fiyat:1400},{rol:'isveren',fiyat:1325.75}]}});
  const baslat={islem:'test_baslat'}, teslim={islem:'teslim',deger:true};
  await Promise.all([uygula(baslat),uygula(baslat)]);
  const ilk=await oku();
  assert.equal(Number(ilk.testTutar),1325.75);
  assert.ok(ilk.testHavuzTarihi);
  assert.equal(ilk.testAktarimTarihi,null);
  assert.equal(ilk.durum,'anlasma');
  await assert.rejects(uygula({islem:'teslim'}),/sorunsuz/);
  assert.deepEqual(await oku(),ilk);
  await Promise.all([uygula(teslim),uygula(teslim)]);
  const son=await oku();
  assert.equal(son.durum,'teslim');
  assert.ok(son.testAktarimTarihi);
  assert.deepEqual(son.testHavuzTarihi,ilk.testHavuzTarihi);
  await uygula(baslat);
  await uygula(teslim);
  assert.deepEqual(await oku(),son);
  const rows=await tasimaGecmisi(db,tasiyici);
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0].testAktarimTarihi,son.testAktarimTarihi);
  console.log('TEST / SİMÜLASYON · eşzamanlı tekrarlar, teslim ve geçmiş başarılı.');
} finally {
  await db.gorusme.deleteMany({where});
  await db.$disconnect();
}
