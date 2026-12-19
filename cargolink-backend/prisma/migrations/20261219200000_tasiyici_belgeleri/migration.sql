-- AlterTable
ALTER TABLE "TasimaBelgesi" ADD COLUMN "dosya_hash" VARCHAR(64);

-- CreateTable
CREATE TABLE "TasiyiciBelgesi" (
    "id" TEXT NOT NULL,
    "tasiyici_profil_id" TEXT NOT NULL,
    "belge_turu" "BelgeTuru" NOT NULL,
    "dosya_adi" VARCHAR(255) NOT NULL,
    "dosya_yolu" VARCHAR(255) NOT NULL,
    "mime" VARCHAR(100) NOT NULL,
    "boyut" INTEGER NOT NULL,
    "dosya_hash" VARCHAR(64) NOT NULL,
    "gecerlilik_tarihi" TIMESTAMP(3),
    "durum" "BelgeDurumu" NOT NULL DEFAULT 'beklemede',
    "red_aciklamasi" TEXT,
    "inceleyen_id" TEXT,
    "inceleme_tarihi" TIMESTAMP(3),
    "on_kontrol" JSONB,
    "sure_uyarisi_gonderildi" BOOLEAN NOT NULL DEFAULT false,
    "yuklenme_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TasiyiciBelgesi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TasiyiciBelgesi_tasiyici_profil_id_idx" ON "TasiyiciBelgesi"("tasiyici_profil_id");

-- CreateIndex
CREATE INDEX "TasiyiciBelgesi_durum_idx" ON "TasiyiciBelgesi"("durum");

-- CreateIndex
CREATE INDEX "TasiyiciBelgesi_dosya_hash_idx" ON "TasiyiciBelgesi"("dosya_hash");

-- AddForeignKey
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_tasiyici_profil_id_fkey" FOREIGN KEY ("tasiyici_profil_id") REFERENCES "TasiyiciProfil"("id") ON DELETE CASCADE ON UPDATE CASCADE;
