import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analizEt, tarihleriBul, belgeNoBul, asciiYap } from '../src/services/belgeAnaliz.js';
import { ilanKurallari, simdiZorunluMu, kuralBul } from '../src/config/belgeKurallari.js';

test('tarihleriBul: geçerli tarihleri bulur, geçersizleri atar', () => {
  assert.deepEqual(tarihleriBul('Düzenleme 01.02.2024 Geçerlilik 15/03/2027 hatalı 31.02.2025'), ['2024-02-01', '2027-03-15']);
});

test('asciiYap: Türkçe karakterleri sadeleştirir', () => {
  assert.equal(asciiYap('SÜRÜCÜ BELGESİ Şoför'), 'surucu belgesi sofor');
});

test('belgeNoBul: belge numarasını yakalar', () => {
  assert.equal(belgeNoBul('Belge No: tr-2024/118'), 'TR-2024/118');
});

test('analizEt: metin yoksa OCR yapılmadı uyarısı verir', () => {
  const s = analizEt('', { beklenen_tur: 'cmr' });
  assert.equal(s.ocr_yapildi, false);
  assert.ok(s.uyarilar.length > 0);
});

test('analizEt: türü tanır ve uyumu işaretler', () => {
  const metin = 'CMR TAŞIMA SENEDİ No: CMR12345 Tarih 10.05.2026 İstanbul Ankara 34 ABC 123';
  const s = analizEt(metin, { beklenen_tur: 'cmr', plaka: '34 ABC 123', cikis_sehri: 'İstanbul', varis_sehri: 'Ankara', simdi: new Date('2026-05-20') });
  assert.equal(s.tahmin_edilen_tur, 'cmr');
  assert.equal(s.tur_uyumlu, true);
  assert.equal(s.belge_no, 'CMR12345');
  assert.ok(s.ilana_ait_ipuclari.length >= 2);
});

test('analizEt: tür uyuşmazlığında uyarı verir', () => {
  const s = analizEt('Bu bir FATURA belgesidir. Fatura No: 98765 Tarih 01.01.2026', { beklenen_tur: 'cmr' });
  assert.equal(s.tur_uyumlu, false);
  assert.ok(s.uyarilar.some(u => u.includes('uyuşmuyor')));
});

test('analizEt: süresi geçmiş tarihi yakalar', () => {
  const s = analizEt('Sürücü belgesi No: 123456 Geçerlilik 01.01.2020', { beklenen_tur: 'surucu_ehliyeti', simdi: new Date('2026-06-01') });
  assert.equal(s.onerilen_gecerlilik, '2020-01-01');
  assert.ok(s.uyarilar.some(u => u.includes('geçmişte')));
});

test('ilanKurallari: uluslararası belgeler yalnızca uluslararası taşımada çıkar', () => {
  assert.equal(ilanKurallari(false).some(k => k.tur === 'cmr'), false);
  assert.equal(ilanKurallari(true).some(k => k.tur === 'cmr'), true);
});

test('simdiZorunluMu: teslim tutanağı yalnızca teslimat aşamasında zorunlu olur', () => {
  const k = kuralBul('teslim_tutanagi')!;
  assert.equal(simdiZorunluMu(k, 'yolda'), false);
  assert.equal(simdiZorunluMu(k, 'teslimat_noktasinda'), true);
  assert.equal(simdiZorunluMu(kuralBul('fatura')!, 'teslim_edildi'), false);
});

import { profilKurallari, aracKurallari } from '../src/config/belgeKurallari.js';

test('kapsam: araç belgeleri araç katmanında, sürücü belgeleri profil katmanında, ilan listesinde hiçbiri yok', () => {
  const ilanTurleri = ilanKurallari(true).map(k => k.tur);
  for (const t of ['arac_ruhsati', 'trafik_sigortasi', 'arac_muayene']) {
    assert.equal(aracKurallari().some(k => k.tur === t), true, `${t} araç listesinde olmalı`);
    assert.equal(profilKurallari().some(k => k.tur === t), false, `${t} profil listesinde olmamalı`);
    assert.equal(ilanTurleri.includes(t as any), false, `${t} ilan listesinde olmamalı`);
  }
  for (const t of ['surucu_ehliyeti', 'src_belgesi', 'yetki_belgesi']) {
    assert.equal(profilKurallari().some(k => k.tur === t), true, `${t} profil listesinde olmalı`);
    assert.equal(ilanTurleri.includes(t as any), false);
  }
});

test('analizEt: ehliyette ad-soyad eşleşmezse uyarı verir', () => {
  const s = analizEt('SÜRÜCÜ BELGESİ Ahmet Yılmaz Belge No: 123456 Geçerlilik 01.01.2030', { beklenen_tur: 'surucu_ehliyeti', ad_soyad: 'Mehmet Kaya', simdi: new Date('2026-06-01') });
  assert.ok(s.uyarilar.some(u => u.includes('ad/soyad')));
  const e = analizEt('SÜRÜCÜ BELGESİ Mehmet Kaya Belge No: 123456 Geçerlilik 01.01.2030', { beklenen_tur: 'surucu_ehliyeti', ad_soyad: 'Mehmet Kaya', simdi: new Date('2026-06-01') });
  assert.ok(e.ilana_ait_ipuclari.includes('Ad ve soyad belgede geçiyor.'));
});

test('analizEt: girilen geçerlilik tarihi belgeyle uyuşmazsa uyarı verir', () => {
  const s = analizEt('Trafik sigortası poliçe No: P-998877 Bitiş 10.10.2027', { beklenen_tur: 'trafik_sigortasi', girilen_gecerlilik: '2029-01-01', simdi: new Date('2026-06-01') });
  assert.ok(s.uyarilar.some(u => u.includes('eşleşmiyor')));
});

test('analizEt: kayıtlı plaka ruhsatta yoksa uyarı verir', () => {
  const s = analizEt('ARAÇ TESCİL BELGESİ RUHSAT Plaka 06 XYZ 99 Belge No: 55443', { beklenen_tur: 'arac_ruhsati', plaka: '34 ABC 123' });
  assert.ok(s.uyarilar.some(u => u.includes('plaka')));
});

import { vergiNoGecerliMi, tcKimlikGecerliMi } from '../src/utils/dogrulama.js';
import { izinVarMi, IZIN_MATRISI } from '../src/config/izinler.js';
import { sirketKurallari } from '../src/config/belgeKurallari.js';

// Test için geçerli sağlama basamağına sahip numara üretir (algoritmanın bağımsız yeniden uygulaması)
function vknUret(ilk9: string): string {
  let toplam = 0;
  for (let i = 0; i < 9; i++) {
    const d = Number(ilk9[i]);
    const t = (d + (9 - i)) % 10;
    let u = (t * 2 ** (9 - i)) % 9;
    if (t !== 0 && u === 0) u = 9;
    toplam += u;
  }
  return ilk9 + String((10 - (toplam % 10)) % 10);
}

test('vergiNoGecerliMi: doğru sağlama basamağını kabul eder, yanlışı reddeder', () => {
  const gecerli = vknUret('123456789');
  assert.equal(vergiNoGecerliMi(gecerli), true);
  const yanlis = gecerli.slice(0, 9) + String((Number(gecerli[9]) + 1) % 10);
  assert.equal(vergiNoGecerliMi(yanlis), false);
  assert.equal(vergiNoGecerliMi('12345'), false);
  assert.equal(vergiNoGecerliMi('abcdefghij'), false);
});

test('tcKimlikGecerliMi: biçim ve sağlama kontrolü (gerçek kimlik numarası kullanılmaz)', () => {
  // Sağlama basamakları algoritmayla üretilmiş SENTETİK numara
  const d = [1, 0, 0, 0, 0, 0, 0, 0, 1];
  const d10 = (((d[0] + d[2] + d[4] + d[6] + d[8]) * 7 - (d[1] + d[3] + d[5] + d[7])) % 10 + 10) % 10;
  const d11 = (d.reduce((a, b) => a + b, 0) + d10) % 10;
  const tc = d.join('') + d10 + d11;
  assert.equal(tcKimlikGecerliMi(tc), true);
  assert.equal(tcKimlikGecerliMi(tc.slice(0, 10) + String((d11 + 1) % 10)), false);
  assert.equal(tcKimlikGecerliMi('00000000000'), false);
  assert.equal(tcKimlikGecerliMi('123'), false);
});

test('RBAC: şirket rolleri yalnızca kendi izinlerine sahip', () => {
  assert.equal(izinVarMi('sahip', 'uye.yonet'), true);
  assert.equal(izinVarMi('operasyon', 'arac.yonet'), true);
  assert.equal(izinVarMi('operasyon', 'belge.yukle'), false);
  assert.equal(izinVarMi('belge_sorumlusu', 'belge.yukle'), true);
  assert.equal(izinVarMi('belge_sorumlusu', 'arac.yonet'), false);
  assert.equal(izinVarMi('surucu', 'sirket.yonet'), false);
  assert.equal(izinVarMi('surucu', 'odeme.gor'), false);
  assert.equal(izinVarMi(null, 'tasima.gor'), false);
  assert.ok(IZIN_MATRISI.yonetici.length >= IZIN_MATRISI.operasyon.length);
});

test('şirket belgeleri yalnızca sirket kapsamında, ilan listesine karışmaz', () => {
  assert.ok(sirketKurallari().some(k => k.tur === 'vergi_levhasi' && k.zorunlu));
  assert.equal(ilanKurallari(true).some(k => k.tur === 'vergi_levhasi'), false);
});

import { plakaNormalize, plakaGecerliMi } from '../src/utils/plaka.js';
import { dogruyaUzaklikKm } from '../src/utils/cografya.js';

test('plaka: normalize ve biçim kontrolü', () => {
  assert.equal(plakaNormalize('  34  abc   123 '), '34 ABC 123');
  assert.equal(plakaGecerliMi('34 ABC 123'), true);
  assert.equal(plakaGecerliMi('06-XY-4567'), true);
  assert.equal(plakaGecerliMi('ABC'), false);
  assert.equal(plakaGecerliMi('12345'), false);          // harf yok
  assert.equal(plakaGecerliMi('34 ABC 123 456 789 0'), false);
});

test('dogruyaUzaklikKm: hat üzerindeki nokta ~0, uzaktaki nokta büyük', () => {
  const ist = { enlem: 41.0, boylam: 29.0 };
  const ank = { enlem: 39.9, boylam: 32.8 };
  const orta = { enlem: (ist.enlem + ank.enlem) / 2, boylam: (ist.boylam + ank.boylam) / 2 };
  assert.ok(dogruyaUzaklikKm(orta, ist, ank) < 1);
  assert.ok(dogruyaUzaklikKm({ enlem: 38.4, boylam: 27.1 }, ist, ank) > 100); // İzmir
});

import { kodUret, rolVerebilirMi } from '../src/utils/ekipKurallari.js';

test('ekip: davet kodu biçimi ve rol verme kuralları', () => {
  const k = kodUret();
  assert.match(k, /^CL-[A-HJ-NP-Z2-9]{8}$/);
  assert.notEqual(kodUret(), kodUret());
  assert.equal(rolVerebilirMi('sahip', 'yonetici'), true);
  assert.equal(rolVerebilirMi('sahip', 'sahip'), false);          // ikinci sahip yaratılamaz
  assert.equal(rolVerebilirMi('yonetici', 'surucu'), true);
  assert.equal(rolVerebilirMi('yonetici', 'yonetici'), false);    // yönetici yönetici atayamaz
  assert.equal(rolVerebilirMi('operasyon', 'surucu'), false);     // yetkisiz rol
  assert.equal(rolVerebilirMi('surucu', 'surucu'), false);
});

import { kisiKurallari } from '../src/config/belgeKurallari.js';

test('kişisel belge kuralları role göre ayrışır', () => {
  const sahip = kisiKurallari('sahip').map(k => k.tur);
  const surucu = kisiKurallari('surucu').map(k => k.tur);
  assert.ok(sahip.includes('yetki_belgesi') && sahip.includes('surucu_ehliyeti'));
  assert.ok(surucu.includes('surucu_ehliyeti') && surucu.includes('src_belgesi'));
  assert.ok(!surucu.includes('yetki_belgesi') && !surucu.includes('tir_karnesi'));   // şirket sahibine ait
  assert.deepEqual(kisiKurallari('operasyon'), []);
  assert.deepEqual(kisiKurallari('belge_sorumlusu'), []);
  assert.equal(kisiKurallari(null).length, profilKurallari().length);                // bireysel taşıyıcı = sahip
});
