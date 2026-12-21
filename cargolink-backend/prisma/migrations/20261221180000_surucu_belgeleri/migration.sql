-- AlterTable
ALTER TABLE "TasiyiciBelgesi" ADD COLUMN "kullanici_id" TEXT;

-- CreateIndex
CREATE INDEX "TasiyiciBelgesi_kullanici_id_idx" ON "TasiyiciBelgesi"("kullanici_id");

-- AddForeignKey
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_kullanici_id_fkey" FOREIGN KEY ("kullanici_id") REFERENCES "Kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- VERİ TAŞIMA (hiçbir veri silinmez): mevcut kişisel belgelerin sahibi, profilin sahibi olan kişidir
UPDATE "TasiyiciBelgesi" tb SET "kullanici_id" = tp."kullanici_id"
FROM "TasiyiciProfil" tp
WHERE tp."id" = tb."tasiyici_profil_id"
  AND tb."kullanici_id" IS NULL
  AND tb."belge_turu" IN ('surucu_ehliyeti', 'src_belgesi', 'psikoteknik', 'yetki_belgesi', 'tir_karnesi');
