import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, pdf, istek } from './yardimci.js';
import * as tbs from '../../src/services/tasiyiciBelgeService.js';

// Sade kurumsal model: davet yok, sürücü hesapsız kayıt, teklifte işe özel belge, bireysel taşıyıcıda araç seçimi yok.
// Kimlikler "z" ile başlar.
(tbs.TasiyiciBelgeService as any).onayiDogrula = async () => {};   // hesap belge onayı bu testin konusu değildir

let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const isv = (id: string) => token(id, 'isveren');
const kul = (id: string, rol: string) => db.kullanici.create({ data: { id, rol, email: `${id}@t.co`, telefon: id, ad: id, soyad: 'Test', sifre_hash: 'x' } as any });
const ilanOlustur = (id: string, isveren: string, extra: object = {}) => db.ilan.create({ data: { id, isveren_id: isveren, baslik: `Ilan ${id}`, aciklama: 'a', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 5,
  yukleme_tarihi: new Date(Date.now() + 86400000), teslim_tarihi: new Date(Date.now() + 3 * 86400000), ...extra } as any });

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  for (const id of ['zk', 'zk2', 'zb', 'zb2']) await kul(id, 'tasiyici');
  for (const id of ['zis', 'zis2']) await kul(id, 'isveren');
  await db.sirket.create({ data: { id: 'zsk', tur: 'kurumsal', unvan: 'Z Lojistik' } as any });
  await db.sirket.create({ data: { id: 'zsk2', tur: 'kurumsal', unvan: 'Y Nakliyat' } as any });
  await db.sirket.create({ data: { id: 'zsb', tur: 'bireysel', unvan: 'zb Test' } as any });
  await db.sirket.create({ data: { id: 'zsb2', tur: 'bireysel', unvan: 'zb2 Test' } as any });
  const uye = (id: string, s: string, k: string) => db.sirketUyesi.create({ data: { id, sirket_id: s, kullanici_id: k, rol: 'sahip' } as any });
  await uye('zu1', 'zsk', 'zk'); await uye('zu2', 'zsk2', 'zk2'); await uye('zu3', 'zsb', 'zb'); await uye('zu4', 'zsb2', 'zb2');
  for (const [pid, kid, plaka] of [['zp1', 'zk', null], ['zp2', 'zk2', null], ['zp3', 'zb', '34ZB001'], ['zp4', 'zb2', '34ZB002']])
    await db.tasiyiciProfil.create({ data: { id: pid, kullanici_id: kid, kapasite_ton: 20, plaka, hizmet_belgesi: 'x', arac_turu: 'Tir', onaylandi: true } as any });
  await db.arac.create({ data: { id: 'zaK', sirket_id: 'zsk', plaka: '34ZK001', arac_turu: 'Tir', kapasite_ton: 20, onaylandi: true } as any });
  await db.arac.create({ data: { id: 'zaK2', sirket_id: 'zsk2', plaka: '34ZK002', arac_turu: 'Tir', kapasite_ton: 20, onaylandi: true } as any });
  await db.arac.create({ data: { id: 'zaB', sirket_id: 'zsb', plaka: '34ZB001', arac_turu: 'Tir', kapasite_ton: 20, onaylandi: false } as any });   // onaysız: bireyselde yine de otomatik atanır
  await db.arac.create({ data: { id: 'zaB2', sirket_id: 'zsb2', plaka: '34ZB002', arac_turu: 'Tir', kapasite_ton: 20 } as any });
});
after(async () => { srv.close(); await db.$disconnect(); });

test('8: davet sistemi yok; kayıtta davet kodu işe yaramaz, taşıyıcı kaydı sade', async () => {
  assert.equal((await istek(T, '/api/davet/CL-AAAAAAAA')).durum, 404);
  assert.equal((await istek(T, '/api/sirket/davetler', { token: t('zk') })).durum, 404);
  assert.equal((await istek(T, '/api/sirket/katil', { token: t('zk'), method: 'POST', body: { davet_kodu: 'CL-AAAAAAAA' } })).durum, 404);

  const temel = { ad: 'Reg', soyad: 'Test', sifre: 'sifre123' };
  // davet_kodu gönderilse de normal kayıt kuralları işler (araç bilgisi olmayan bireysel kayıt reddedilir)
  const d = await istek(T, '/api/auth/register', { method: 'POST', body: { ...temel, email: 'zreg0@t.co', telefon: '05559990000', rol: 'tasiyici', davet_kodu: 'CL-AAAAAAAA' } });
  assert.equal(d.durum, 400);
  assert.equal(await db.kullanici.count({ where: { email: 'zreg0@t.co' } }), 0);
});

test('8: bireysel kayıtta araç zorunlu; kurumsal kayıtta araç alınmaz (sonradan eklenir)', async () => {
  const temel = { ad: 'Reg', soyad: 'Test', sifre: 'sifre123', rol: 'tasiyici' };
  assert.equal((await istek(T, '/api/auth/register', { method: 'POST', body: { ...temel, email: 'zreg1@t.co', telefon: '05559990001', hesap_turu: 'bireysel' } })).durum, 400);
  assert.equal((await istek(T, '/api/auth/register', { method: 'POST', body: { ...temel, email: 'zreg1@t.co', telefon: '05559990001', hesap_turu: 'bireysel', arac_tipi: 'Tir', plaka: '34 ZR 001' } })).durum, 400);   // kapasite yok
  const b = await istek(T, '/api/auth/register', { method: 'POST', body: { ...temel, email: 'zreg1@t.co', telefon: '05559990001', hesap_turu: 'bireysel', arac_tipi: 'Tir', plaka: '34 ZR 001', kapasite_ton: 12 } });
  assert.equal(b.durum, 201, JSON.stringify(b.json));
  const bs = await db.sirket.findFirst({ where: { uyeler: { some: { kullanici: { email: 'zreg1@t.co' } } } }, include: { araclar: true } });
  assert.equal(bs?.tur, 'bireysel'); assert.equal(bs?.araclar.length, 1);

  const k = await istek(T, '/api/auth/register', { method: 'POST', body: { ...temel, email: 'zreg2@t.co', telefon: '05559990002', hesap_turu: 'kurumsal', arac_tipi: 'Tir', plaka: '34 ZR 002', kapasite_ton: 10,
    sirket: { unvan: 'Reg Lojistik', vergi_no: '1234567890', vergi_dairesi: 'Meram' } } });
  assert.equal(k.durum, 201, JSON.stringify(k.json));
  const ks = await db.sirket.findUnique({ where: { vergi_no: '1234567890' }, include: { araclar: true, uyeler: { include: { kullanici: { include: { tasiyici_profil: true } } } } } });
  assert.equal(ks?.tur, 'kurumsal');
  assert.equal(ks?.araclar.length, 0, 'kayıtta araç açılmamalı');
  assert.equal(ks?.uyeler[0].kullanici.tasiyici_profil?.plaka, null);
  assert.equal((await db.arac.findUnique({ where: { plaka: '34ZR002' } })), null);
  // Araç sonradan şirket hesabından eklenir
  const giris = await istek(T, '/api/auth/login', { method: 'POST', body: { email: 'zreg2@t.co', sifre: 'sifre123' } });
  assert.equal(giris.durum, 200, JSON.stringify(giris.json));
  const ekle = await istek(T, '/api/araclar', { token: giris.json.veri.token, method: 'POST', body: { plaka: '34 ZR 002', arac_turu: 'Tir', kapasite_ton: 18 } });
  assert.equal(ekle.durum, 201, JSON.stringify(ekle.json));
  assert.equal(Number((await db.tasiyiciProfil.findUnique({ where: { kullanici_id: ks!.uyeler[0].kullanici_id } }))?.kapasite_ton), 18);
});

test('8: ilan açarken istenen belgeler listeden seçilir ve doğrulanır', async () => {
  assert.equal((await istek(T, '/api/teklif-belgeleri/turler', { token: isv('zis') })).json.veri.length, 4);
  assert.equal((await istek(T, '/api/teklif-belgeleri/turler', { token: t('zk') })).durum, 403);
  const govde = (d: object) => ({ baslik: 'Konya Ankara', cikis_sehri: 'Konya', varis_sehri: 'Ankara', yuk_turu: 'Genel', tonaj: 10, yukleme_tarihi: '2027-01-10', teslim_tarihi: '2027-01-12', ...d });
  assert.equal((await istek(T, '/api/jobs', { token: isv('zis'), method: 'POST', body: govde({ istenen_belgeler: ['cmr', 'icat_edilmis'] }) })).durum, 400);
  const ok = await istek(T, '/api/jobs', { token: isv('zis'), method: 'POST', body: govde({ istenen_belgeler: ['cmr', 'nakliyat_sigortasi', 'cmr'] }) });
  assert.equal(ok.durum, 201, JSON.stringify(ok.json));
  assert.deepEqual([...ok.json.veri.istenen_belgeler].sort(), ['cmr', 'nakliyat_sigortasi']);
  const yok = await istek(T, '/api/jobs', { token: isv('zis'), method: 'POST', body: govde({}) });
  assert.deepEqual(yok.json.veri.istenen_belgeler, []);
});

test('8: teklif, istenen işe özel belgeler yüklenmeden verilemez; belgeler teklife bağlanır ve işveren görür (bireysel ve kurumsal)', async () => {
  await ilanOlustur('zi1', 'zis', { istenen_belgeler: ['nakliyat_sigortasi', 'adr_belgesi'] });
  const teklif = (k: string) => istek(T, '/api/teklifler', { token: t(k), method: 'POST', body: { ilan_id: 'zi1', teklif_fiyat: 1000, tahmini_sure: '2 gün' } });

  const bos = await teklif('zk');
  assert.equal(bos.durum, 400);
  assert.match(bos.json.mesaj, /Nakliyat/);

  const yukle = (k: string, tur: string, g: object = pdf('belge')) => istek(T, '/api/teklif-belgeleri/ilan/zi1', { token: t(k), method: 'POST', body: { belge_turu: tur, ...g } });
  assert.equal((await yukle('zk', 'cmr')).durum, 400);                                                     // istenmeyen tür
  assert.equal((await yukle('zk', 'nakliyat_sigortasi', { dosya_adi: 'x.exe', icerik_base64: Buffer.from('MZ binary').toString('base64') })).durum, 400);   // PDF/JPG/PNG dışı
  assert.equal((await yukle('zk', 'nakliyat_sigortasi')).durum, 201);
  const l1 = (await istek(T, '/api/teklif-belgeleri/ilan/zi1', { token: t('zk') })).json.veri;
  assert.deepEqual(l1.istenen.map((x: any) => [x.tur, !!x.belge]), [['nakliyat_sigortasi', true], ['adr_belgesi', false]]);
  assert.equal((await teklif('zk')).durum, 400);                                                           // hâlâ eksik
  assert.equal((await yukle('zk', 'adr_belgesi')).durum, 201);

  // başka şirketin taslağı bu şirkete sayılmaz
  assert.equal((await teklif('zk2')).durum, 400);

  const ok = await teklif('zk');
  assert.equal(ok.durum, 201, JSON.stringify(ok.json));
  const bagli = await db.belge.findMany({ where: { kapsam: 'teklif', teklif_id: ok.json.veri.id } });
  assert.deepEqual(bagli.map(b => b.belge_turu).sort(), ['adr_belgesi', 'nakliyat_sigortasi']);

  // bireysel taşıyıcı da aynı kuralla
  assert.equal((await teklif('zb')).durum, 400);
  await yukle('zb', 'nakliyat_sigortasi'); await yukle('zb', 'adr_belgesi');
  const ob = await teklif('zb');
  assert.equal(ob.durum, 201, JSON.stringify(ob.json));

  // işveren tekliflerle birlikte belgeleri görür ve indirebilir
  const liste = (await istek(T, '/api/teklifler/ilan/zi1', { token: isv('zis') })).json.veri;
  const tk = liste.find((x: any) => x.id === ok.json.veri.id);
  assert.equal(tk.belgeler.length, 2);
  const belgeId = tk.belgeler[0].id;
  assert.equal((await istek(T, `/api/belgeler/${belgeId}/dosya-baglanti`, { token: isv('zis') })).durum, 200);
  assert.equal((await istek(T, `/api/belgeler/${belgeId}/dosya-baglanti`, { token: isv('zis2') })).durum, 404);   // başka işveren
  assert.equal((await istek(T, `/api/belgeler/${belgeId}/dosya-baglanti`, { token: t('zb') })).durum, 404);      // rakip taşıyıcı
  assert.equal((await istek(T, `/api/belgeler/${belgeId}/dosya-baglanti`, { token: t('zk') })).durum, 200);      // belgeyi yükleyen şirket

  // teklif beklemedeyken belge yenilenebilir (yeni sürüm), eski sürüm güncel olmaktan çıkar
  assert.equal((await yukle('zk', 'adr_belgesi', pdf('yeni'))).durum, 201);
  const surumler = await db.belge.findMany({ where: { kapsam: 'teklif', teklif_id: ok.json.veri.id, belge_turu: 'adr_belgesi' }, orderBy: { surum_no: 'asc' } });
  assert.deepEqual(surumler.map(b => [b.surum_no, b.guncel_surum]), [[1, false], [2, true]]);

  // belge istenmeyen ilanda teklif eskisi gibi verilir
  await ilanOlustur('zi0', 'zis');
  assert.equal((await istek(T, '/api/teklifler', { token: t('zk'), method: 'POST', body: { ilan_id: 'zi0', teklif_fiyat: 900 } })).durum, 201);
});

test('8: taslak belge teklife bağlanmadan işverene görünmez', async () => {
  await ilanOlustur('zi2', 'zis', { istenen_belgeler: ['cmr'] });
  const y = await istek(T, '/api/teklif-belgeleri/ilan/zi2', { token: t('zk2'), method: 'POST', body: { belge_turu: 'cmr', ...pdf('taslak') } });
  assert.equal(y.durum, 201);
  assert.equal((await istek(T, `/api/belgeler/${y.json.veri.id}/dosya-baglanti`, { token: isv('zis') })).durum, 404);
  assert.equal((await istek(T, `/api/belgeler/${y.json.veri.id}/dosya-baglanti`, { token: t('zk2') })).durum, 200);
  assert.equal((await istek(T, '/api/teklif-belgeleri/ilan/zi2', { token: isv('zis') })).durum, 403);   // işveren taşıyıcı uç noktasını kullanamaz
});

test('8: bireysel taşıyıcıda araç otomatik atanır, araç/sürücü seçimi yoktur, aynı anda tek iş', async () => {
  await ilanOlustur('zi3', 'zis'); await ilanOlustur('zi4', 'zis');
  const ver = async (ilan: string) => (await istek(T, '/api/teklifler', { token: t('zb2'), method: 'POST', body: { ilan_id: ilan, teklif_fiyat: 700, tahmini_sure: '1' } })).json.veri.id as string;
  const t3 = await ver('zi3'); const t4 = await ver('zi4');
  assert.equal((await istek(T, `/api/teklifler/${t3}/kabul`, { token: isv('zis'), method: 'PATCH' })).durum, 200);
  assert.equal((await db.teklif.findUnique({ where: { id: t3 } }))?.arac_id, 'zaB2');          // araç seçimi olmadan otomatik
  const ikinci = await istek(T, `/api/teklifler/${t4}/kabul`, { token: isv('zis'), method: 'PATCH' });
  assert.equal(ikinci.durum, 400, JSON.stringify(ikinci.json));
  assert.match(ikinci.json.mesaj, /devam eden/);
  assert.equal((await db.ilan.findUnique({ where: { id: 'zi4' } }))?.durum, 'aktif');         // ikinci ilan eşleşmedi
  assert.equal((await istek(T, '/api/araclar/ilan/zi3/ata', { token: t('zb2'), method: 'POST', body: { arac_id: 'zaB2' } })).durum, 400);
  // işi bitince (teslim) yeni iş kabul edilebilir
  await db.ilan.update({ where: { id: 'zi3' }, data: { durum: 'tamamlandi' } });
  assert.equal((await istek(T, `/api/teklifler/${t4}/kabul`, { token: isv('zis'), method: 'PATCH' })).durum, 200);
});

test('8: kurumsalda sürücü yoktur; iş onaylanınca işveren şirket iletişim bilgisini görür, araç atanır', async () => {
  await ilanOlustur('zi5', 'zis');
  const t5 = (await istek(T, '/api/teklifler', { token: t('zk'), method: 'POST', body: { ilan_id: 'zi5', teklif_fiyat: 800, tahmini_sure: '1' } })).json.veri.id as string;

  // kabulden önce şirket iletişim bilgisi takip ekranında yoktur (ilan henüz eşleşmedi)
  const onceTeklifler = JSON.stringify((await istek(T, '/api/teklifler/ilan/zi5', { token: isv('zis') })).json.veri);
  assert.ok(!onceTeklifler.includes('surucu'));

  assert.equal((await istek(T, `/api/teklifler/${t5}/kabul`, { token: isv('zis'), method: 'PATCH' })).durum, 200);
  assert.equal((await db.teklif.findUnique({ where: { id: t5 } }))?.arac_id, 'zaK');

  const isvDurum = (await istek(T, '/api/takip/ilan/zi5', { token: isv('zis') })).json.veri;
  assert.equal(isvDurum.surucu, undefined);
  assert.deepEqual([isvDurum.iletisim.unvan, isvDurum.iletisim.telefon, isvDurum.iletisim.eposta], ['Z Lojistik', 'zk', 'zk@t.co']);   // şirket sahibi üzerinden
  assert.equal((await istek(T, '/api/takip/ilan/zi5', { token: isv('zis2') })).durum, 403);   // ilgisiz işveren göremez
  assert.equal((await istek(T, '/api/araclar/ilan/zi5/surucu', { token: t('zk'), method: 'POST', body: { surucu_id: 'x' } })).durum, 404);
  const atama = await istek(T, '/api/araclar/ilan/zi5', { token: t('zk') });
  assert.equal(atama.json.veri.suruculer, undefined); assert.equal(atama.json.veri.atanan_surucu, undefined);
});

test('8: kurumsal belge seti: K1 + ODY4 (koşullu) şirket sahibinden, araçta taşıt kartı; sürücü belgeleri istenmez', async () => {
  const liste = (await istek(T, '/api/tasiyici-belgeleri', { token: t('zk') })).json.veri;
  const kisisel = liste.liste.filter((k: any) => k.kapsam === 'profil').map((k: any) => k.tur).sort();
  assert.deepEqual(kisisel, ['ody4_belgesi', 'yetki_belgesi']);
  assert.equal(liste.liste.find((k: any) => k.tur === 'ody4_belgesi').zorunlu, false);
  assert.deepEqual(liste.araclar[0].liste.map((k: any) => k.tur).sort(), ['arac_muayene', 'arac_ruhsati', 'tasit_karti', 'trafik_sigortasi']);

  const yarin = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  const yukle = (k: string, g: object) => istek(T, '/api/tasiyici-belgeleri', { token: t(k), method: 'POST', body: g });
  assert.equal((await yukle('zk', { belge_turu: 'ody4_belgesi', ...pdf('ody4') })).durum, 201);
  assert.equal((await yukle('zk', { belge_turu: 'yetki_belgesi', gecerlilik_tarihi: yarin, ...pdf('k1') })).durum, 201);
  assert.equal((await yukle('zk', { belge_turu: 'tasit_karti', arac_id: 'zaK', ...pdf('tasit') })).durum, 201);
  assert.equal((await yukle('zk', { belge_turu: 'surucu_ehliyeti', gecerlilik_tarihi: yarin, ...pdf('ehliyet') })).durum, 400);   // kurumsalda sürücü belgesi yok
  assert.equal((await yukle('zk', { belge_turu: 'src_belgesi', gecerlilik_tarihi: yarin, ...pdf('src') })).durum, 400);
  // bireysel taşıyıcıdan kurumsala özel belge istenmez/kabul edilmez
  assert.equal((await yukle('zb2', { belge_turu: 'ody4_belgesi', ...pdf('ody4') })).durum, 400);
  assert.equal((await yukle('zb2', { belge_turu: 'tasit_karti', arac_id: 'zaB2', ...pdf('tasit') })).durum, 400);
  const bl = (await istek(T, '/api/tasiyici-belgeleri', { token: t('zb2') })).json.veri;
  assert.ok(bl.liste.some((k: any) => k.tur === 'surucu_ehliyeti'));                       // bireysel işi kendi yürütür: ehliyet/SRC istenir
  assert.ok(!bl.araclar[0].liste.some((k: any) => k.tur === 'tasit_karti'));
});
