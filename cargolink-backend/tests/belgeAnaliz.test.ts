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

import { profilKurallari } from '../src/config/belgeKurallari.js';

test('kapsam: araç ve sürücü belgeleri profil katmanında, ilan listesinde çıkmaz', () => {
  const ilanTurleri = ilanKurallari(true).map(k => k.tur);
  for (const t of ['arac_ruhsati', 'surucu_ehliyeti', 'src_belgesi', 'trafik_sigortasi', 'arac_muayene', 'yetki_belgesi']) {
    assert.equal(ilanTurleri.includes(t as any), false, `${t} ilan listesinde olmamalı`);
    assert.equal(profilKurallari().some(k => k.tur === t), true, `${t} profil listesinde olmalı`);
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
