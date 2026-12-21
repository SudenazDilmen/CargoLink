import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import db from '../../src/config/db.js';
import { uygulama, token, pdf, yarin, istek } from './yardimci.js';

// Aşama 5a: filo yöneticisi rolü + aktif şirket seçimi. Kendi verisini kendisi kurar (kimlikler "f" ile başlar).
let srv: Server; let T = '';
const t = (id: string) => token(id, 'tasiyici');
const kul = (id: string, ad: string) => db.kullanici.create({ data: { id, rol: 'tasiyici', email: `${id}@t.co`, telefon: id, ad, soyad: 'Test', sifre_hash: 'x' } as any });

before(async () => {
  srv = uygulama().listen(0); T = `http://localhost:${(srv.address() as any).port}`;
  for (const [id, ad] of [['f1', 'SahipA'], ['f2', 'FiloYon'], ['f3', 'Cift'], ['f4', 'SahipB'], ['f5', 'YoneticiA']]) await kul(id, ad);
  for (const [pid, kid, plaka] of [['fp1', 'f1', '34FA001'], ['fp4', 'f4', '34FB001']])
    await db.tasiyiciProfil.create({ data: { id: pid, kullanici_id: kid, kapasite_ton: 10, plaka, hizmet_belgesi: 'x', arac_turu: 'Tir' } as any });
  for (const [sid, unvan] of [['fa', 'A Lojistik'], ['fb', 'B Nakliyat']]) await db.sirket.create({ data: { id: sid, tur: 'kurumsal', unvan } as any });
  const uye = (id: string, s: string, k: string, rol: string) => db.sirketUyesi.create({ data: { id, sirket_id: s, kullanici_id: k, rol } as any });
  await uye('fu1', 'fa', 'f1', 'sahip'); await uye('fu2', 'fa', 'f2', 'filo_yoneticisi'); await uye('fu3', 'fa', 'f3', 'surucu');
  await uye('fu4', 'fb', 'f4', 'sahip'); await uye('fu5', 'fa', 'f5', 'yonetici');
  await db.arac.create({ data: { id: 'faA', sirket_id: 'fa', plaka: '34FA001', arac_turu: 'Tir', kapasite_ton: 20 } as any });
  await db.arac.create({ data: { id: 'fbA', sirket_id: 'fb', plaka: '34FB001', arac_turu: 'Tir', kapasite_ton: 20 } as any });
  await db.belge.create({ data: { id: 'fa-vergi', kapsam: 'sirket', tasiyici_profil_id: 'fp1', sirket_id: 'fa', yukleyen_id: 'f1', belge_turu: 'vergi_levhasi',
    dosya_adi: 'v.pdf', dosya_yolu: 'v.pdf', mime: 'application/pdf', boyut: 10, durum: 'onaylandi' } as any });
  await db.belge.create({ data: { id: 'fa-ruhsat', kapsam: 'arac', tasiyici_profil_id: 'fp1', sirket_id: 'fa', arac_id: 'faA', yukleyen_id: 'f1', belge_turu: 'arac_ruhsati',
    dosya_adi: 'r.pdf', dosya_yolu: 'r.pdf', mime: 'application/pdf', boyut: 10, durum: 'onaylandi' } as any });
});
after(async () => { srv.close(); await db.$disconnect(); });

test('5a: filo yöneticisi araçları görür ve yönetir; şirket yönetimi ve ekip yetkisi yok', async () => {
  const a = await istek(T, '/api/araclar', { token: t('f2') });
  assert.equal(a.durum, 200, JSON.stringify(a.json));
  assert.ok(JSON.stringify(a.json).includes('34FA001'));
  assert.equal((await istek(T, '/api/sirket', { token: t('f2') })).durum, 200);                                            // sirket.gor var
  assert.equal((await istek(T, '/api/sirket', { token: t('f2'), method: 'PUT', body: { unvan: 'Hack' } })).durum, 403);   // sirket.yonet yok
  assert.equal((await istek(T, '/api/sirket/davetler', { token: t('f2'), method: 'POST', body: { rol: 'surucu' } })).durum, 403);
});

test('5a: filo yöneticisi yalnızca araç belgesi yükler ve görür; şirket belgesine erişemez', async () => {
  const ok = await istek(T, '/api/tasiyici-belgeleri', { token: t('f2'), method: 'POST', body: { belge_turu: 'trafik_sigortasi', arac_id: 'faA', gecerlilik_tarihi: yarin(), ...pdf('sigorta') } });
  assert.equal(ok.durum, 201, JSON.stringify(ok.json));
  const b = await db.belge.findUnique({ where: { id: ok.json.veri.id } });
  assert.deepEqual([b?.kapsam, b?.sirket_id, b?.yukleyen_id, b?.tasiyici_profil_id], ['arac', 'fa', 'f2', 'fp1']);
  const red = await istek(T, '/api/tasiyici-belgeleri', { token: t('f2'), method: 'POST', body: { belge_turu: 'vergi_levhasi', ...pdf('v') } });
  assert.equal(red.durum, 403);
  // dosya erişimi: araç belgesi evet, şirket belgesi hayır
  assert.equal((await istek(T, `/api/tasiyici-belgeleri/${ok.json.veri.id}/dosya-baglanti`, { token: t('f2') })).durum, 200);
  assert.equal((await istek(T, '/api/tasiyici-belgeleri/fa-ruhsat/dosya-baglanti', { token: t('f2') })).durum, 404);   // erişim var, ama örnek kaydın dosyası depoda yok (403 DEĞİL)
  assert.equal((await istek(T, '/api/tasiyici-belgeleri/fa-vergi/dosya-baglanti', { token: t('f2') })).durum, 403);
  // merkezi liste yalnızca araç belgeleri
  const l = (await istek(T, '/api/belge-merkezi?tum_surumler=1', { token: t('f2') })).json.veri.belgeler;
  assert.ok(l.length >= 2 && l.every((x: any) => x.kapsam === 'arac'), JSON.stringify(l.map((x: any) => x.kapsam)));
  // kendi belge ekranı: şirket belgeleri listede yok, araçlar var
  const liste = (await istek(T, '/api/tasiyici-belgeleri', { token: t('f2') })).json.veri;
  assert.equal(liste.liste.length, 0);
  assert.ok(liste.araclar.some((x: any) => x.arac_id === 'faA'));
  // kıyas: yönetici hepsini görür
  const y = (await istek(T, '/api/belge-merkezi?tum_surumler=1', { token: t('f5') })).json.veri.belgeler.map((x: any) => x.kapsam);
  assert.ok(y.includes('sirket') && y.includes('arac'));
});

test('5a: yönetici filo yöneticisi daveti oluşturur; filo yöneticisi oluşturamaz', async () => {
  const d = await istek(T, '/api/sirket/davetler', { token: t('f5'), method: 'POST', body: { rol: 'filo_yoneticisi' } });
  assert.equal(d.durum, 201, JSON.stringify(d.json));
  assert.equal(d.json.veri.rol, 'filo_yoneticisi');
  assert.equal((await istek(T, '/api/sirket/davetler', { token: t('f2'), method: 'POST', body: { rol: 'surucu' } })).durum, 403);
});

test('5a: çoklu şirket — davet koduyla katıl, üyelikleri listele, aktif şirketi değiştir', async () => {
  const davet = await istek(T, '/api/sirket/davetler', { token: t('f4'), method: 'POST', body: { rol: 'operasyon' } });
  assert.equal(davet.durum, 201);
  const kod = davet.json.veri.kod;

  assert.equal((await istek(T, '/api/sirket/uyeliklerim', { token: t('f3') })).json.veri.length, 1);
  const k = await istek(T, '/api/sirket/katil', { token: t('f3'), method: 'POST', body: { davet_kodu: kod } });
  assert.equal(k.durum, 201, JSON.stringify(k.json));
  assert.equal((await istek(T, '/api/sirket/katil', { token: t('f3'), method: 'POST', body: { davet_kodu: kod } })).durum, 404); // kod tek kullanımlık

  const u = (await istek(T, '/api/sirket/uyeliklerim', { token: t('f3') })).json.veri;
  assert.deepEqual(u.map((x: any) => x.sirket_id).sort(), ['fa', 'fb']);
  assert.equal(u.find((x: any) => x.aktif_secili).sirket_id, 'fa');           // varsayılan: ilk üyelik

  // fa'da sürücü → araç listesi göremez (arac.gor yok)
  assert.equal((await istek(T, '/api/araclar', { token: t('f3') })).durum, 403);
  // fb'ye geç → operasyon rolü: fb'nin araçlarını görür, fa'nınkini görmez
  const s = await istek(T, '/api/sirket/aktif', { token: t('f3'), method: 'PUT', body: { sirket_id: 'fb' } });
  assert.equal(s.durum, 200); assert.equal(s.json.veri.rol, 'operasyon');
  const al = JSON.stringify((await istek(T, '/api/araclar', { token: t('f3') })).json);
  assert.ok(al.includes('34FB001') && !al.includes('34FA001'));

  // üyesi olmadığı şirkete geçemez
  await kul('f6', 'Yabanci');
  assert.equal((await istek(T, '/api/sirket/aktif', { token: t('f3'), method: 'PUT', body: { sirket_id: 'fb2yok' } })).durum, 403);
  assert.equal((await istek(T, '/api/sirket/aktif', { token: t('f6'), method: 'PUT', body: { sirket_id: 'fa' } })).durum, 403);
  assert.equal((await istek(T, '/api/sirket/aktif', { token: t('f3'), method: 'PUT', body: {} })).durum, 400);
});

test('5a: aktif şirket pasifleşirse ilk aktif üyeliğe düşer; aktif şirketteki belge o şirketin profiline bağlanır', async () => {
  // f3 şu an fb'de operasyon; fb'de belge yükleme yetkisi yok → 403 (rol aktif şirkete göre)
  assert.equal((await istek(T, '/api/tasiyici-belgeleri', { token: t('f3'), method: 'POST', body: { belge_turu: 'trafik_sigortasi', arac_id: 'fbA', gecerlilik_tarihi: yarin(), ...pdf('x') } })).durum, 403);
  // fb'deki üyelik kapatılınca fa'ya geri düşer
  await db.sirketUyesi.update({ where: { sirket_id_kullanici_id: { sirket_id: 'fb', kullanici_id: 'f3' } }, data: { aktif: false } });
  const u = (await istek(T, '/api/sirket/uyeliklerim', { token: t('f3') })).json.veri;
  assert.deepEqual(u.map((x: any) => [x.sirket_id, x.aktif_secili]), [['fa', true]]);
  // kendi profili olan sahip (f4, fb) başka şirkette (fa) çalışan olarak belge yüklerse fa'nın profiline bağlanır
  await db.sirketUyesi.create({ data: { id: 'fu44', sirket_id: 'fa', kullanici_id: 'f4', rol: 'filo_yoneticisi' } as any });
  await db.kullanici.update({ where: { id: 'f4' }, data: { aktif_sirket_id: 'fa' } });
  const r = await istek(T, '/api/tasiyici-belgeleri', { token: t('f4'), method: 'POST', body: { belge_turu: 'arac_muayene', arac_id: 'faA', gecerlilik_tarihi: yarin(), ...pdf('muayene') } });
  assert.equal(r.durum, 201, JSON.stringify(r.json));
  const b = await db.belge.findUnique({ where: { id: r.json.veri.id } });
  assert.deepEqual([b?.sirket_id, b?.tasiyici_profil_id], ['fa', 'fp1']);   // fb'nin profili (fp4) DEĞİL
});
