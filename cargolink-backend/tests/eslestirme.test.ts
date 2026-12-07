// Çalıştırmak için: npm test
// Veritabanı gerektirmez; şehir/mesafe ve puanlama mantığını saf fonksiyonlar olarak test eder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEHIRLER, sehirBul, normalize, rotaBilgisi, enYakinSehir } from '../src/utils/sehirler.js';
import { skorla, ilanUyumYuzdesi, AGIRLIK, type IlanGirdi, type ProfilGirdi, type Referans } from '../src/services/eslestirmeScoring.js';

// ---------- Şehir ve mesafe ----------

test('81 il tanımlı ve hepsi benzersiz', () => {
  assert.equal(SEHIRLER.length, 81);
  assert.equal(new Set(SEHIRLER.map((s) => normalize(s.ad))).size, 81);
});

test('Türkçe karakter ve büyük/küçük harf farkı şehir bulmayı bozmaz', () => {
  assert.equal(sehirBul('İSTANBUL')?.ad, 'İstanbul');
  assert.equal(sehirBul('istanbul')?.ad, 'İstanbul');
  assert.equal(sehirBul('  Şanlıurfa ')?.ad, 'Şanlıurfa');
  assert.equal(sehirBul('SANLIURFA')?.ad, 'Şanlıurfa');
  assert.equal(sehirBul('Iğdır')?.ad, 'Iğdır');
  assert.equal(sehirBul('izmir')?.ad, 'İzmir');
  assert.equal(sehirBul('İstanbul (Avrupa)')?.ad, 'İstanbul');
  assert.equal(sehirBul('Antep')?.ad, 'Gaziantep');
  assert.equal(sehirBul('Afyon')?.ad, 'Afyonkarahisar');
  assert.equal(sehirBul('Atlantis'), null);
  assert.equal(sehirBul(''), null);
  assert.equal(sehirBul(undefined), null);
});

// "Kuş uçuşu × 1,3" yöntemi yaklaşıktır: düz karayollarında fazla, dolambaçlı
// yollarda az çıkar. Gerçek karayolu mesafesine göre ±%20 tolerans kabul edilir.
const yaklasik = (hesaplanan: number, gercek: number, ad: string) =>
  assert.ok(
    Math.abs(hesaplanan - gercek) <= gercek * 0.2,
    `${ad}: hesaplanan ${hesaplanan} km, gerçek ≈ ${gercek} km (±%20 dışında)`
  );

test('Bilinen güzergâhların yaklaşık mesafeleri gerçek karayolu mesafesine ±%20 yakın', () => {
  const ia = rotaBilgisi('İstanbul', 'Ankara')!;
  yaklasik(ia.mesafe_km, 450, 'İstanbul-Ankara');
  yaklasik(rotaBilgisi('İstanbul', 'İzmir')!.mesafe_km, 480, 'İstanbul-İzmir');
  yaklasik(rotaBilgisi('Ankara', 'Konya')!.mesafe_km, 260, 'Ankara-Konya');
  yaklasik(rotaBilgisi('Ankara', 'Adana')!.mesafe_km, 490, 'Ankara-Adana');
  yaklasik(rotaBilgisi('İzmir', 'Antalya')!.mesafe_km, 450, 'İzmir-Antalya');
  assert.equal(rotaBilgisi('Ankara', 'Ankara')!.mesafe_km, 0);
  assert.equal(rotaBilgisi('Ankara', 'Yokşehir'), null);
  // Süre = mesafe / 60 km/sa
  assert.equal(ia.sure_saat, Math.round((ia.mesafe_km / 60) * 10) / 10);
});

test('Mesafe simetrik', () => {
  assert.equal(rotaBilgisi('Van', 'Edirne')!.mesafe_km, rotaBilgisi('Edirne', 'Van')!.mesafe_km);
});

test('enYakinSehir koordinattan şehri bulur', () => {
  assert.equal(enYakinSehir({ enlem: 39.9, boylam: 32.8 }).ad, 'Ankara');
  assert.equal(enYakinSehir({ enlem: 41.0, boylam: 29.0 }).ad, 'İstanbul');
});

// ---------- Puanlama ----------

const ankara = sehirBul('Ankara')!;
const gidaIlani: IlanGirdi = {
  yuk_turu: 'Gıda', tonaj: 20, esya_ozelligi: null, aciklama: 'Paletli gıda', cikis_sehri: 'Ankara',
};
const profil = (o: Partial<ProfilGirdi> = {}): ProfilGirdi => ({
  arac_turu: 'Tir', kapasite_ton: 25, ortalama_puan: 0, deneyim_yili: 0, ...o,
});
const ref = (kaynak: Referans['kaynak'], sehir: string): Referans => {
  const s = sehirBul(sehir)!;
  return { enlem: s.enlem, boylam: s.boylam, sehir: s.ad, kaynak };
};

test('Kapasitesi yetmeyen taşıyıcı elenir (null)', () => {
  assert.equal(skorla(gidaIlani, profil({ kapasite_ton: 10 }), null), null);
});

test('Kapasite tam yetiyorsa ve yeterliyse aday olur', () => {
  assert.ok(skorla(gidaIlani, profil({ kapasite_ton: 20 }), null));
  assert.equal(skorla({ ...gidaIlani, tonaj: 0 }, profil(), null), null);
});

test('Gıda için frigorifik tır, normal tırdan daha yüksek puan alır', () => {
  const frigo = skorla(gidaIlani, profil({ arac_turu: 'Frigorifik_Tir' }), null)!;
  const tir = skorla(gidaIlani, profil({ arac_turu: 'Tir' }), null)!;
  assert.ok(frigo.arac > tir.arac);
  assert.ok(frigo.toplam > tir.toplam);
});

test('Kimya için tanker, makine için lowbed en uygun araçtır', () => {
  const kimya: IlanGirdi = { ...gidaIlani, yuk_turu: 'Kimya' };
  assert.ok(skorla(kimya, profil({ arac_turu: 'Tanker' }), null)!.arac > skorla(kimya, profil({ arac_turu: 'Tir' }), null)!.arac);
  const makine: IlanGirdi = { ...gidaIlani, yuk_turu: 'Makine' };
  assert.ok(skorla(makine, profil({ arac_turu: 'Lowbed' }), null)!.arac > skorla(makine, profil({ arac_turu: 'Kamyonet' }), null)!.arac);
});

test('"Soğuk zincir" ifadesi yük türünden bağımsız olarak frigorifik aracı öne çıkarır', () => {
  const ilan: IlanGirdi = { ...gidaIlani, yuk_turu: 'Diğer', esya_ozelligi: 'Kırılabilir, Soğuk zincir' };
  assert.equal(skorla(ilan, profil({ arac_turu: 'Frigorifik_Tir' }), null)!.arac, 25);
  assert.ok(skorla(ilan, profil({ arac_turu: 'Tir' }), null)!.arac < 10);
});

test('Yüksek ortalama puan ve deneyim toplamı artırır; puansız taşıyıcıya orta puan verilir', () => {
  const yeni = skorla(gidaIlani, profil(), null)!;
  const deneyimli = skorla(gidaIlani, profil({ ortalama_puan: 5, deneyim_yili: 10 }), null)!;
  assert.equal(yeni.puan, 10);          // 20 puanın yarısı
  assert.equal(deneyimli.puan, 20);
  assert.equal(deneyimli.deneyim, 10);
  assert.ok(deneyimli.toplam > yeni.toplam);
  assert.match(yeni.sebepler.puan, /Yeni taşıyıcı/);
});

test('Toplam hiçbir zaman 100\'ü aşmaz, negatif olmaz', () => {
  const en = skorla({ ...gidaIlani, tonaj: 25 }, profil({ arac_turu: 'Frigorifik_Tir', ortalama_puan: 5, deneyim_yili: 30 }), ref('arac_konumu', 'Ankara'))!;
  assert.ok(en.toplam <= 100 && en.toplam >= 0, `toplam=${en.toplam}`);
  const en_kotu = skorla({ ...gidaIlani, tonaj: 1 }, profil({ arac_turu: 'Lowbed', kapasite_ton: 40, deneyim_yili: -3 }), ref('arac_konumu', 'Edirne'))!;
  assert.ok(en_kotu.toplam >= 0);
});

test('Konum: yük şehrindeki araç, uzaktakinden daha yüksek konum puanı alır', () => {
  const yakin = skorla(gidaIlani, profil(), ref('arac_konumu', 'Ankara'))!;
  const uzak = skorla(gidaIlani, profil(), ref('arac_konumu', 'Edirne'))!;
  assert.equal(yakin.konum_km, 0);
  assert.equal(yakin.konum, 25);
  assert.equal(uzak.konum, 0);          // 600 km'den uzak: sıfır
  assert.ok(yakin.toplam > uzak.toplam);
  assert.match(yakin.sebepler.konum, /yük çıkış şehrinde/);
});

test('Konum bilinmiyorsa düşük nötr puan (6)', () => {
  const s = skorla(gidaIlani, profil(), null)!;
  assert.equal(s.konum, 6);
  assert.equal(s.konum_km, null);
  assert.equal(s.bos_donus, false);
});

test('Boş dönüş: devam eden işi yükün çıkış şehrine yakın biten taşıyıcı işaretlenir', () => {
  const bos = skorla(gidaIlani, profil(), ref('devam_eden_is', 'Ankara'))!;
  assert.equal(bos.bos_donus, true);
  assert.match(bos.sebepler.konum, /Boş dönüş fırsatı/);

  // Yakın değilse (İstanbul→Ankara ~450 km) boş dönüş sayılmaz
  const uzak = skorla(gidaIlani, profil(), ref('devam_eden_is', 'İstanbul'))!;
  assert.equal(uzak.bos_donus, false);

  // Aynı mesafe ama sadece konum bildirimiyse boş dönüş sayılmaz
  const konum = skorla(gidaIlani, profil(), ref('arac_konumu', 'Ankara'))!;
  assert.equal(konum.bos_donus, false);
});

test('Çıkış şehri tanınmazsa konum puanı nötr kalır ve çökmez', () => {
  const s = skorla({ ...gidaIlani, cikis_sehri: 'Bilinmeyen' }, profil(), ref('arac_konumu', 'Ankara'))!;
  assert.equal(s.konum, 6);
  assert.match(s.sebepler.konum, /tanınamadı/);
});

test('Taşıyıcı tarafı uyum yüzdesi 0-100 arasındadır ve konuma duyarlıdır', () => {
  const yakin = ilanUyumYuzdesi(skorla(gidaIlani, profil({ arac_turu: 'Frigorifik_Tir' }), ref('arac_konumu', 'Ankara'))!);
  const uzak = ilanUyumYuzdesi(skorla(gidaIlani, profil({ arac_turu: 'Frigorifik_Tir' }), ref('arac_konumu', 'Edirne'))!);
  assert.ok(yakin <= 100 && uzak >= 0);
  assert.ok(yakin > uzak);
});

// ---------- Gerçek kullanımdan çıkan hata senaryoları ----------

test('Konumu yük şehrinde olan büyük araç, konumu bilinmeyen tam kapasiteli araçtan önde olmalı', () => {
  // Ankara→İzmir, 10 ton gıda, soğuk zincir
  const ilan: IlanGirdi = {
    yuk_turu: 'Gıda', tonaj: 10, esya_ozelligi: null, aciklama: 'soğuk zincir', cikis_sehri: 'Ankara',
  };
  // Taşıyıcı 1: 25 tonluk tır, konumu Ankara olarak bildirilmiş
  const t1 = skorla(ilan, profil({ arac_turu: 'Tir', kapasite_ton: 25 }), ref('arac_konumu', 'Ankara'))!;
  // Taşıyıcı 2: 10 tonluk kamyon, konumu bilinmiyor
  const t2 = skorla(ilan, profil({ arac_turu: 'Kamyon', kapasite_ton: 10 }), null)!;
  assert.ok(t1.toplam > t2.toplam, `T1=${t1.toplam} T2=${t2.toplam}: konumu bilinen/yakın taşıyıcı geride kaldı`);
  assert.ok(t1.toplam - t2.toplam >= 5, 'fark anlamlı olmalı');
});

test('Konumunu bildirmek, bildirmemekten hiçbir zaman dezavantajlı olmaz (aynı araç, 450 km içinde)', () => {
  const bildirilmis = skorla(gidaIlani, profil(), ref('arac_konumu', 'İstanbul'))!;   // ~450 km
  const bildirilmemis = skorla(gidaIlani, profil(), null)!;
  assert.ok(bildirilmis.toplam >= bildirilmemis.toplam - 1);
});

test('Çok büyük araç elenmez ama tam uyumlu araca göre geride kalır (fark sınırlı)', () => {
  const tam = skorla({ ...gidaIlani, tonaj: 10 }, profil({ kapasite_ton: 10 }), null)!;
  const buyuk = skorla({ ...gidaIlani, tonaj: 10 }, profil({ kapasite_ton: 40 }), null)!;
  assert.ok(tam.kapasite > buyuk.kapasite);
  assert.ok(buyuk.kapasite >= 20 * 0.4, 'taban puanın altına düşmemeli');
  assert.ok(tam.kapasite - buyuk.kapasite <= 12);
});

test('Ağırlıkların toplamı 100', () => {
  assert.equal(Object.values(AGIRLIK).reduce((a, b) => a + b, 0), 100);
});

test('Ankara örnek şehir verisi doğru', () => {
  assert.ok(Math.abs(ankara.enlem - 39.93) < 0.1 && Math.abs(ankara.boylam - 32.86) < 0.1);
});
