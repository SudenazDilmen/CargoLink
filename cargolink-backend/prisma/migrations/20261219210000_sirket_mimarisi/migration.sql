-- AlterEnum
ALTER TYPE "BelgeTuru" ADD VALUE 'vergi_levhasi';
ALTER TYPE "BelgeTuru" ADD VALUE 'ticaret_sicil';
ALTER TYPE "BelgeTuru" ADD VALUE 'imza_sirkuleri';

-- CreateEnum
CREATE TYPE "SirketTuru" AS ENUM ('bireysel', 'kurumsal');

-- CreateEnum
CREATE TYPE "SirketRolu" AS ENUM ('sahip', 'yonetici', 'operasyon', 'belge_sorumlusu', 'surucu');

-- AlterTable
ALTER TABLE "Teklif" ADD COLUMN "sirket_id" TEXT;

-- AlterTable
ALTER TABLE "TasiyiciBelgesi" ADD COLUMN "sirket_id" TEXT;

-- CreateTable
CREATE TABLE "Sirket" (
    "id" TEXT NOT NULL,
    "tur" "SirketTuru" NOT NULL,
    "unvan" VARCHAR(200) NOT NULL,
    "vergi_no" VARCHAR(10),
    "vergi_dairesi" VARCHAR(100),
    "adres" TEXT,
    "telefon" VARCHAR(20),
    "yetki_belge_no" VARCHAR(50),
    "onaylandi" BOOLEAN NOT NULL DEFAULT false,
    "ortalama_puan" DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    "deneyim_yili" INTEGER NOT NULL DEFAULT 0,
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sirket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SirketUyesi" (
    "id" TEXT NOT NULL,
    "sirket_id" TEXT NOT NULL,
    "kullanici_id" TEXT NOT NULL,
    "rol" "SirketRolu" NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SirketUyesi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Arac" (
    "id" TEXT NOT NULL,
    "sirket_id" TEXT NOT NULL,
    "plaka" TEXT NOT NULL,
    "arac_turu" "AracTuru" NOT NULL,
    "kapasite_ton" DECIMAL(8,2) NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "onaylandi" BOOLEAN NOT NULL DEFAULT false,
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Arac_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Sirket_vergi_no_key" ON "Sirket"("vergi_no");
CREATE UNIQUE INDEX "SirketUyesi_sirket_id_kullanici_id_key" ON "SirketUyesi"("sirket_id", "kullanici_id");
CREATE INDEX "SirketUyesi_kullanici_id_idx" ON "SirketUyesi"("kullanici_id");
CREATE UNIQUE INDEX "Arac_plaka_key" ON "Arac"("plaka");
CREATE INDEX "Arac_sirket_id_idx" ON "Arac"("sirket_id");

-- AddForeignKey
ALTER TABLE "SirketUyesi" ADD CONSTRAINT "SirketUyesi_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SirketUyesi" ADD CONSTRAINT "SirketUyesi_kullanici_id_fkey" FOREIGN KEY ("kullanici_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Arac" ADD CONSTRAINT "Arac_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Teklif" ADD CONSTRAINT "Teklif_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================
-- VERİ TAŞIMA: her mevcut taşıyıcı için "bireysel" şirket oluştur.
-- Şirket ve araç id'si = TasiyiciProfil.id (eşleme deterministik, tekrar çalışsa zarar vermez).
-- Eski tablolara dokunulmaz, hiçbir veri silinmez.
-- ============================================================
INSERT INTO "Sirket" ("id", "tur", "unvan", "onaylandi", "ortalama_puan", "deneyim_yili", "olusturma_tarihi")
SELECT tp."id", 'bireysel', k."ad" || ' ' || k."soyad", tp."onaylandi", tp."ortalama_puan", tp."deneyim_yili", k."olusturma_tarihi"
FROM "TasiyiciProfil" tp
JOIN "Kullanici" k ON k."id" = tp."kullanici_id"
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "SirketUyesi" ("id", "sirket_id", "kullanici_id", "rol", "aktif")
SELECT gen_random_uuid()::text, tp."id", tp."kullanici_id", 'sahip', true
FROM "TasiyiciProfil" tp
ON CONFLICT ("sirket_id", "kullanici_id") DO NOTHING;

INSERT INTO "Arac" ("id", "sirket_id", "plaka", "arac_turu", "kapasite_ton", "aktif", "onaylandi")
SELECT tp."id", tp."id", tp."plaka", tp."arac_turu", tp."kapasite_ton", true, tp."onaylandi"
FROM "TasiyiciProfil" tp
ON CONFLICT ("id") DO NOTHING;

UPDATE "Teklif" t SET "sirket_id" = tp."id"
FROM "TasiyiciProfil" tp
WHERE tp."kullanici_id" = t."tasiyici_id" AND t."sirket_id" IS NULL;

UPDATE "TasiyiciBelgesi" SET "sirket_id" = "tasiyici_profil_id" WHERE "sirket_id" IS NULL;
