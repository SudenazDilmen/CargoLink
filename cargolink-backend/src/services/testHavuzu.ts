import type { Gorusme, Prisma } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';
import { gun } from './filo.js';

type Kayit = Pick<Gorusme,'id'|'isveren'|'durum'|'bas'|'fiyatlar'|'testHavuzTarihi'|'testAktarimTarihi'>;
type Oturum = {id:string; rol:string};
type Komut = {islem:'test_baslat'|'teslim'; deger?:unknown};

export async function testKilidi(tx:Prisma.TransactionClient, gorusmeId:string, kim:Oturum){
  if(kim.rol!=='isveren') throw new HttpError(403,'Bu işlem yalnızca yük sahibine açık.');
  // Eş zamanlı tekrarlar kilit açılınca önceki işlemin sonucunu görür.
  await tx.$queryRaw`SELECT id FROM "Gorusme" WHERE id=${gorusmeId} AND isveren=${kim.id} FOR UPDATE`;
}

// Yalnızca yerel simülasyon durumu. Tutar, kabul edilen son fiyat üzerinden sabitlenir.
export function testGecisi(g:Kayit, kim:Oturum, komut:Komut, simdi=new Date()) {
  if(kim.rol!=='isveren' || kim.id!==g.isveren)
    throw new HttpError(403,'Bu işlemi yalnızca görüşmenin yük sahibi yapabilir.');

  if(komut.islem==='test_baslat'){
    if(g.testHavuzTarihi) return null;
    if(g.durum!=='anlasma') throw new HttpError(409,'Test ödemesi için geçerli bir fiyat anlaşması gerekli.');
    const son=Array.isArray(g.fiyatlar) ? g.fiyatlar.at(-1) : null;
    const tutar=son && typeof son==='object' && !Array.isArray(son) ? son.fiyat : null;
    if(typeof tutar!=='number' || tutar<=0 || !/^\d{1,10}(\.\d{1,2})?$/.test(String(tutar)))
      throw new HttpError(409,'Anlaşma fiyatı bulunamadı veya geçersiz.');
    return {testTutar:tutar,testHavuzTarihi:simdi};
  }

  if(komut.islem!=='teslim') throw new HttpError(400,'Geçersiz işlem.');
  if(g.durum==='teslim') return null;
  if(g.durum!=='anlasma' || gun(simdi)<g.bas)
    throw new HttpError(409,'Teslim onayı için anlaşma yapılmalı ve yükleme tarihi gelmelidir.');
  if(g.testHavuzTarihi){
    if(komut.deger!==true) throw new HttpError(409,'Sanal havuzda test ödemesi var. Görüşmeyi yenileyip sorunsuz teslimi onaylayın.');
    return {durum:'teslim',testAktarimTarihi:simdi};
  }
  if(komut.deger===true) throw new HttpError(409,'Sanal havuzda test ödemesi yok.');
  return {durum:'teslim'};
}

export async function testKaydet(tx:Prisma.TransactionClient,g:Kayit,kim:Oturum,komut:Komut){
  const data=testGecisi(g,kim,komut);
  if(!data) return;
  const {count}=await tx.gorusme.updateMany({
    where:{id:g.id,isveren:kim.id,durum:'anlasma',testHavuzTarihi:g.testHavuzTarihi,testAktarimTarihi:null},
    data
  });
  if(!count) throw new HttpError(409,'Görüşme değişti. Lütfen yenileyin.');
}
