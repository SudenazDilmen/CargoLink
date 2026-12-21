// Yerel uploads/belgeler klasöründeki mevcut belge dosyalarını S3 uyumlu depoya kopyalar.
// Kullanım: DEPO_SURUCU=s3 (+ S3_* değişkenleri) ayarlıyken: npm run depo:tasi
// Kopyalama güvenlidir: yerel dosyalar silinmez, depoda zaten olan dosya atlanır.
import 'dotenv/config';
import { promises as fs } from 'fs';
import path from 'path';
import { YUKLEME_KLASORU, depo } from '../src/depo/depo.js';
import db from '../src/config/db.js';

async function main() {
  const hedef = await depo();
  if (hedef.ad !== 's3') throw new Error('Hedef sürücü s3 değil: DEPO_SURUCU=s3 ayarlayın.');
  const [a, b] = await Promise.all([
    db.belge.findMany({ where: { kapsam: 'ilan' }, select: { dosya_yolu: true, mime: true } }),
    db.belge.findMany({ where: { kapsam: { not: 'ilan' } }, select: { dosya_yolu: true, mime: true } })
  ]);
  let kopyalandi = 0, atlandi = 0, eksik = 0;
  for (const { dosya_yolu, mime } of [...a, ...b]) {
    if (await hedef.var(dosya_yolu)) { atlandi++; continue; }
    try {
      const veri = await fs.readFile(path.join(YUKLEME_KLASORU, path.basename(dosya_yolu)));
      await hedef.yaz(dosya_yolu, veri, mime);
      kopyalandi++;
    } catch { eksik++; console.warn('Yerelde bulunamadı:', dosya_yolu); }
  }
  console.log(`Kopyalandı: ${kopyalandi}, zaten vardı: ${atlandi}, yerelde bulunamayan: ${eksik}`);
  await db.$disconnect();
}
main().catch((h) => { console.error(h.message); process.exit(1); });
