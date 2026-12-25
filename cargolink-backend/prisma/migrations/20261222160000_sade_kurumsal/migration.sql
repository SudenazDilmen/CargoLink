-- Sade kurumsal model: davet sistemi kalkar, sürücüler hesapsız şirket kaydı olur, teklifte işe özel belge istenir.

-- 1) Yeni enum değerleri (aynı migration içinde kullanılmaz)
ALTER TYPE "BelgeTuru" ADD VALUE 'nakliyat_sigortasi';
ALTER TYPE "BelgeTuru" ADD VALUE 'adr_belgesi';
ALTER TYPE "BelgeKapsami" ADD VALUE 'teklif';

-- Kurumsal taşıyıcı kayıtta araç girmez: profildeki plaka boş olabilir
ALTER TABLE "TasiyiciProfil" ALTER COLUMN "plaka" DROP NOT NULL;

-- 2) İlanda işverenin istediği belgeler, belgenin bağlı olduğu teklif
ALTER TABLE "Ilan" ADD COLUMN "istenen_belgeler" "BelgeTuru"[] DEFAULT ARRAY[]::"BelgeTuru"[];
ALTER TABLE "TasiyiciBelgesi" ADD COLUMN "teklif_id" TEXT;
CREATE INDEX "TasiyiciBelgesi_teklif_id_idx" ON "TasiyiciBelgesi"("teklif_id");
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_teklif_id_fkey" FOREIGN KEY ("teklif_id") REFERENCES "Teklif"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3) Sürücü tablosu (giriş hesabı yok)
CREATE TABLE "Surucu" (
    "id" TEXT NOT NULL,
    "sirket_id" TEXT NOT NULL,
    "ad" VARCHAR(80) NOT NULL,
    "soyad" VARCHAR(80) NOT NULL,
    "telefon" VARCHAR(20) NOT NULL,
    "ehliyet_sinifi" VARCHAR(10),
    "ehliyet_gecerlilik" TIMESTAMP(3),
    "musait" BOOLEAN NOT NULL DEFAULT true,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Surucu_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Surucu_sirket_id_idx" ON "Surucu"("sirket_id");
CREATE UNIQUE INDEX "Surucu_sirket_id_telefon_key" ON "Surucu"("sirket_id", "telefon");
ALTER TABLE "Surucu" ADD CONSTRAINT "Surucu_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4) Mevcut hesaplı sürücüleri aynı kimlikle taşı (eski teklif/atama bağlantıları bozulmaz)
INSERT INTO "Surucu" ("id", "sirket_id", "ad", "soyad", "telefon", "ehliyet_sinifi", "ehliyet_gecerlilik", "musait", "aktif", "olusturma_tarihi")
SELECT k."id", su."sirket_id", k."ad", k."soyad", k."telefon", su."ehliyet_sinifi", su."ehliyet_gecerlilik", su."musait", su."aktif", su."olusturma_tarihi"
FROM "SirketUyesi" su JOIN "Kullanici" k ON k."id" = su."kullanici_id"
WHERE su."rol" = 'surucu'
ON CONFLICT DO NOTHING;

-- Sürücü kaydına dönüşmeyen eski bağlantıları temizle, sonra bağları Surucu tablosuna çevir
UPDATE "Teklif" SET "surucu_id" = NULL WHERE "surucu_id" IS NOT NULL AND "surucu_id" NOT IN (SELECT "id" FROM "Surucu");
UPDATE "TasimaAtamasi" SET "surucu_id" = NULL WHERE "surucu_id" IS NOT NULL AND "surucu_id" NOT IN (SELECT "id" FROM "Surucu");
ALTER TABLE "Teklif" DROP CONSTRAINT "Teklif_surucu_id_fkey";
ALTER TABLE "Teklif" ADD CONSTRAINT "Teklif_surucu_id_fkey" FOREIGN KEY ("surucu_id") REFERENCES "Surucu"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TasimaAtamasi" DROP CONSTRAINT "TasimaAtamasi_surucu_id_fkey";
ALTER TABLE "TasimaAtamasi" ADD CONSTRAINT "TasimaAtamasi_surucu_id_fkey" FOREIGN KEY ("surucu_id") REFERENCES "Surucu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5) Sürücü hesapları artık şirket üyesi değil; sürücü alanları SirketUyesi'nden kalkar
UPDATE "SirketUyesi" SET "aktif" = false WHERE "rol" = 'surucu';
ALTER TABLE "SirketUyesi" DROP COLUMN "ehliyet_sinifi", DROP COLUMN "ehliyet_gecerlilik", DROP COLUMN "musait";

-- 6) Davet sistemi tamamen kalkar
DROP TABLE "SirketDavet";
