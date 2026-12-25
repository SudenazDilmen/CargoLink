-- Sade kurumsal model, 2. adım: sürücü kavramı tamamen kalkar. İletişim şirket üzerindendir.
-- Yeni belge türleri: ODY4 belgesi (kurumsal, koşullu) ve taşıt kartı (kurumsal araç belgesi)
ALTER TYPE "BelgeTuru" ADD VALUE IF NOT EXISTS 'ody4_belgesi';
ALTER TYPE "BelgeTuru" ADD VALUE IF NOT EXISTS 'tasit_karti';

-- Yalnızca sürücü bilgisi taşıyan (araçsız) atama kayıtları anlamını yitirir
DELETE FROM "TasimaAtamasi" WHERE "arac_id" IS NULL;

ALTER TABLE "Teklif" DROP CONSTRAINT IF EXISTS "Teklif_surucu_id_fkey";
ALTER TABLE "Teklif" DROP COLUMN IF EXISTS "surucu_id";
ALTER TABLE "TasimaAtamasi" DROP CONSTRAINT IF EXISTS "TasimaAtamasi_surucu_id_fkey";
ALTER TABLE "TasimaAtamasi" DROP COLUMN IF EXISTS "surucu_id";

DROP TABLE IF EXISTS "Surucu";
