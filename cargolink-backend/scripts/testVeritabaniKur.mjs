// Entegrasyon test veritabanını kurar: temiz DB → migration'lar → (4b öncesi) eski veri → 4b → sonrası migration'lar.
// GÜVENLİK: yalnızca adı "_test" ile biten bir veritabanında çalışır; geliştirme/üretim veritabanını ASLA silmez.
// Kullanım:  TEST_DATABASE_URL=postgresql://postgres:SIFRE@localhost:5435/cargolink_test node scripts/testVeritabaniKur.mjs
import pg from 'pg'; import fs from 'fs'; import path from 'path';
const url = process.env.TEST_DATABASE_URL;
if (!url) { console.error('TEST_DATABASE_URL gerekli.'); process.exit(1); }
const u = new URL(url); const dbAdi = u.pathname.slice(1);
if (!/_test$/.test(dbAdi)) { console.error(`Güvenlik: veritabanı adı "_test" ile bitmeli (verilen: ${dbAdi}).`); process.exit(1); }
const yonetim = new URL(url); yonetim.pathname = '/postgres';
const ana = new pg.Client({ connectionString: yonetim.toString() }); await ana.connect();
await ana.query(`DROP DATABASE IF EXISTS "${dbAdi}" WITH (FORCE)`); await ana.query(`CREATE DATABASE "${dbAdi}"`); await ana.end();
const c = new pg.Client({ connectionString: url }); await c.connect();
const d = 'prisma/migrations'; const mig = fs.readdirSync(d).filter(x => fs.statSync(path.join(d, x)).isDirectory()).sort();
const HEDEF = '20261221240000_merkezi_belge';   // eski veri bu migration'dan hemen önce eklenir
let n = 0;
async function ekle(tablo, ozel = {}) {
  const cols = (await c.query(`SELECT column_name c, data_type t, udt_name u FROM information_schema.columns WHERE table_name=$1 AND is_nullable='NO' AND column_default IS NULL`, [tablo])).rows;
  const v = { ...ozel };
  for (const k of cols) { if (k.c in v) continue; n++;
    if (k.t === 'USER-DEFINED') v[k.c] = (await c.query(`SELECT enumlabel FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname=$1 LIMIT 1`, [k.u])).rows[0].enumlabel;
    else if (k.t.includes('timestamp')) v[k.c] = new Date().toISOString(); else if (['integer', 'numeric'].includes(k.t)) v[k.c] = 1; else if (k.t === 'double precision') v[k.c] = 39.9; else if (k.t === 'boolean') v[k.c] = false; else v[k.c] = 'x' + n + tablo; }
  const ks = Object.keys(v);
  await c.query(`INSERT INTO "${tablo}"(${ks.map(x => `"${x}"`).join(',')}) VALUES (${ks.map((_, i) => '$' + (i + 1)).join(',')})`, ks.map(x => v[x]));
}
for (const m of mig) {
  if (m === HEDEF) {
    // --- 4b ÖNCESİ "ESKİ" VERİ ---
    await ekle('Kullanici', { id: 'k1', rol: 'isveren', email: 'is@t.co', telefon: '1' });
    await ekle('Kullanici', { id: 'k2', rol: 'tasiyici', email: 'tas@t.co', telefon: '2' });
    await ekle('Kullanici', { id: 'k3', rol: 'tasiyici', email: 'sur@t.co', telefon: '3' });
    await ekle('Kullanici', { id: 'k9', rol: 'admin', email: 'adm@t.co', telefon: '9' });
    await ekle('TasiyiciProfil', { id: 'p2', kullanici_id: 'k2' });
    await ekle('Sirket', { id: 's1', tur: 'kurumsal', unvan: 'Test Lojistik' });
    await ekle('SirketUyesi', { id: 'u2', sirket_id: 's1', kullanici_id: 'k2', rol: 'sahip' });
    await ekle('SirketUyesi', { id: 'u3', sirket_id: 's1', kullanici_id: 'k3', rol: 'surucu' });
    await ekle('Arac', { id: 'a1', sirket_id: 's1', plaka: '06ABC123' });
    await ekle('Ilan', { id: 'i1', isveren_id: 'k1', durum: 'eslesme' });
    await ekle('Teklif', { id: 'tk1', ilan_id: 'i1', tasiyici_id: 'k2', durum: 'kabul_edildi', sirket_id: 's1', arac_id: 'a1' });
    await ekle('TasimaBelgesi', { id: 'tb1', ilan_id: 'i1', yukleyen_id: 'k1', belge_turu: 'fatura', dosya_yolu: 'eski-fatura.pdf', yuklenme_tarihi: '2026-01-01T00:00:00Z' });
    await ekle('TasimaBelgesi', { id: 'tb2', ilan_id: 'i1', yukleyen_id: 'k1', belge_turu: 'fatura', dosya_yolu: 'eski-fatura2.pdf', yuklenme_tarihi: '2026-02-01T00:00:00Z' });
    await ekle('TasiyiciBelgesi', { id: 'tr1', tasiyici_profil_id: 'p2', arac_id: 'a1', sirket_id: 's1', belge_turu: 'arac_ruhsati', dosya_hash: 'h1', dosya_yolu: 'ruhsat.pdf', durum: 'onaylandi' });
    await ekle('TasiyiciBelgesi', { id: 'tr2', tasiyici_profil_id: 'p2', kullanici_id: 'k3', sirket_id: 's1', belge_turu: 'surucu_ehliyeti', dosya_hash: 'h2', dosya_yolu: 'ehliyet.pdf', yuklenme_tarihi: '2026-01-01T00:00:00Z' });
    await ekle('TasiyiciBelgesi', { id: 'tr3', tasiyici_profil_id: 'p2', kullanici_id: 'k3', sirket_id: 's1', belge_turu: 'surucu_ehliyeti', dosya_hash: 'h3', dosya_yolu: 'ehliyet2.pdf', yuklenme_tarihi: '2026-03-01T00:00:00Z' });
    await ekle('TasiyiciBelgesi', { id: 'tr4', tasiyici_profil_id: 'p2', sirket_id: 's1', belge_turu: 'vergi_levhasi', dosya_hash: 'h4', dosya_yolu: 'vergi.pdf' });
    const once = (await c.query(`SELECT (SELECT count(*)::int FROM "TasimaBelgesi") tb, (SELECT count(*)::int FROM "TasiyiciBelgesi") tr`)).rows[0];
    console.log('4b ÖNCESİ kayıt:', JSON.stringify(once));
  }
  try { await c.query(fs.readFileSync(path.join(d, m, 'migration.sql'), 'utf8')); }
  catch (e) { console.error('MIGRATION HATASI', m, e.message); process.exit(1); }
  }
console.log('Tüm migration\'lar uygulandı: ' + dbAdi);
await c.end();
