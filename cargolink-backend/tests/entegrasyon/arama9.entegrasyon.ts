import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, istek } from './yardimci.js';

// İşveren taşıyıcı arama: çıkış ili + varış ili + gidiş tarihi; boş dönüş önce. Kimlikler "y" ile başlar.
let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const isv = (id: string) => token(id, 'isveren');
const gunEkle = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const kul = (id: string, rol: string, soyad = 'Kaya') => db.kullanici.create({ data: { id, rol, email: `${id}@t.co`, telefon: `0555${id}`, ad: id, soyad, sifre_hash: 'x' } as any });
const sirket = (id: string, tur: string, unvan: string, extra: object = {}) => db.sirket.create({ data: { id, tur, unvan, ...extra } as any });
const uye = (sid: string, kid: string) => db.sirketUyesi.create({ data: { id: `u${sid}`, sirket_id: sid, kullanici_id: kid, rol: 'sahip' } as any });
const arac = (id: string, sid: string, plaka: string, kap = 20) => db.arac.create({ data: { id, sirket_id: sid, plaka, arac_turu: 'Tir', kapasite_ton: kap, onaylandi: true } as any });
const devamEdenIs = async (n: string, sid: string, kid: string, cikis: string, varis: string, teslimGun: number, durum = 'eslesme') => {
  await db.ilan.create({ data: { id: `yi${n}`, isveren_id: 'yis', baslik: `Is ${n}`, aciklama: 'a', cikis_sehri: cikis, varis_sehri: varis, yuk_turu: 'Genel', tonaj: 5,
    yukleme_tarihi: new Date(), teslim_tarihi: new Date(Date.now() + teslimGun * 86400000), durum } as any });
  await db.teklif.create({ data: { id: `yt${n}`, ilan_id: `yi${n}`, sirket_id: sid, tasiyici_id: kid, teklif_fiyat: 1000, tahmini_sure: '1', mesaj: 'x', durum: 'kabul_edildi' } as any });
};

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  await kul('yis', 'isveren');
  for (const id of ['yb', 'yc', 'yd', 'ye', 'yf']) await kul(id, 'tasiyici');
  // yb: bireysel, Konya→Ankara işi gidişten önce bitiyor (Ankara'da boş dönüş), onaylı
  await sirket('ysb', 'bireysel', 'yb Kaya', { onaylandi: true, ortalama_puan: 4.5 }); await uye('ysb', 'yb'); await arac('yaB', 'ysb', '34YB001');
  await devamEdenIs('1', 'ysb', 'yb', 'Konya', 'Ankara', 5);
  // yc: kurumsal, iki araç (10 ton), Eskişehir merkezli, boşta
  await sirket('ysc', 'kurumsal', 'Y Lojistik A.Ş.', { sehir: 'Eskişehir' }); await uye('ysc', 'yc'); await arac('yaC1', 'ysc', '34YC001', 10); await arac('yaC2', 'ysc', '34YC002', 10);
  // yd: çok uzak (Van), boşta
  await sirket('ysd', 'bireysel', 'yd Kaya', { sehir: 'Van' }); await uye('ysd', 'yd'); await arac('yaD', 'ysd', '34YD001');
  // ye: gidiş gününde hâlâ yolda (Ankara'ya gidiyor, 20 gün sonra bitiyor)
  await sirket('yse', 'bireysel', 'ye Kaya'); await uye('yse', 'ye'); await arac('yaE', 'yse', '34YE001');
  await devamEdenIs('2', 'yse', 'ye', 'Konya', 'Ankara', 20);
  // yf: araçsız şirket (listelenmez)
  await sirket('ysf', 'kurumsal', 'Araçsız Ltd'); await uye('ysf', 'yf');
});
after(async () => { srv.close(); await db.$disconnect(); });

const ara = (q: Record<string, string>, k = isv('yis')) => istek(T, `/api/eslestirme/tasiyicilar?${new URLSearchParams(q)}`, { token: k });
// Diğer test dosyalarının bıraktığı şirketler aynı veritabanında olabilir; yalnızca bu dosyanın taşıyıcılarına bakılır
const BENIM = ['yb K.', 'Y Lojistik A.Ş.', 'yd K.', 'ye K.', 'Araçsız Ltd'];
const adlar = (r: any) => r.json.veri.sonuclar.map((x: any) => x.ad).filter((a: string) => BENIM.includes(a));
const temel = () => ({ cikis: 'Ankara', varis: 'İzmir', tarih: gunEkle(6) });

test('9: yalnızca işveren arar; doğrulamalar', async () => {
  assert.equal((await ara(temel(), t('yb'))).durum, 403);
  assert.equal((await istek(T, '/api/eslestirme/tasiyicilar?cikis=Ankara&varis=İzmir&tarih=' + gunEkle(6))).durum, 401);
  assert.equal((await ara({ ...temel(), cikis: 'Atlantis' })).durum, 400);
  assert.equal((await ara({ ...temel(), varis: 'Ankara' })).durum, 400);                       // aynı il
  assert.equal((await ara({ ...temel(), tarih: '06-01-2027' })).durum, 400);
  assert.equal((await ara({ ...temel(), tarih: '2027-02-31' })).durum, 400);
  assert.equal((await ara({ ...temel(), tarih: gunEkle(-3) })).durum, 400);                    // geçmiş
  assert.equal((await ara({ ...temel(), tonaj: '-2' })).durum, 400);
  assert.equal((await ara({ ...temel(), yaricap: 'abc' })).durum, 400);
});

test('9: boş dönüş öne çıkar, yolda/uzak/araçsız elenir, kişisel veri sızmaz', async () => {
  const r = await ara(temel());
  assert.equal(r.durum, 200, JSON.stringify(r.json));
  const liste = r.json.veri.sonuclar;
  assert.deepEqual(adlar(r), ['yb K.', 'Y Lojistik A.Ş.']);                 // yd uzak, ye yolda, yf araçsız
  const bos = liste.find((x: any) => x.ad === 'yb K.'); const kurumsal = liste.find((x: any) => x.ad === 'Y Lojistik A.Ş.');
  assert.equal(bos.bos_donus, true); assert.equal(bos.konum.sehir, 'Ankara'); assert.equal(bos.konum.km, 0);
  assert.equal(bos.tur, 'bireysel'); assert.equal(bos.onayli, true);
  assert.equal(kurumsal.bos_donus, false); assert.equal(kurumsal.konum.sehir, 'Eskişehir'); assert.equal(kurumsal.arac.musait, 2);
  const ham = JSON.stringify(r.json);
  assert.ok(!ham.includes('@t.co') && !ham.includes('0555') && !ham.includes('yb Kaya'), 'soyad, e-posta ve telefon paylaşılmamalı');
});

test('9: yarıçap, onaylı ve tonaj filtreleri', async () => {
  assert.ok(adlar(await ara({ ...temel(), yaricap: '3000' })).includes('yd K.'));   // uzak olan da gelir
  assert.deepEqual(adlar(await ara({ ...temel(), onayli: 'true' })), ['yb K.']);
  assert.deepEqual(adlar(await ara({ ...temel(), tonaj: '15' })), ['yb K.']);   // kurumsalın araçları 10 ton
  assert.deepEqual(adlar(await ara({ ...temel(), yaricap: '0' })), ['yb K.']);  // yalnızca boş dönüş/aynı il
});

test('9: tarih kayınca müsaitlik değişir (iş bitmeden gidiş)', async () => {
  const erken = adlar(await ara({ ...temel(), tarih: gunEkle(2) }));
  assert.ok(!erken.includes('yb K.'));                                                        // işi 5. gün bitiyor, 2. gün müsait değil
  const gec = adlar(await ara({ ...temel(), tarih: gunEkle(25) }));
  assert.ok(gec.includes('yb K.'));
});

test('9: filtresiz çağrı tüm taşıyıcıları listeler (iletişim bilgisi yok); kısmi filtre reddedilir', async () => {
  const r = await ara({});
  assert.equal(r.durum, 200, JSON.stringify(r.json));
  assert.equal(r.json.veri.filtre, null);
  assert.ok(r.json.veri.toplam >= 1);
  const k = r.json.veri.sonuclar[0];
  assert.ok(k.sirket_id && k.tasiyici_id && k.ad);            // iş isteği sirket_id ile gönderilir
  assert.equal(k.bos_donus, false); assert.equal(k.konum, null);
  const govde = JSON.stringify(r.json);
  assert.ok(!/telefon|eposta|email|@t\.co/i.test(govde));
  assert.equal((await ara({ cikis: 'Ankara' })).durum, 400);  // yalnızca bir alan: filtre eksik
  assert.equal((await ara({ tarih: gunEkle(3) })).durum, 400);
  assert.equal((await ara({ tonaj: '-1' })).durum, 400);
});
