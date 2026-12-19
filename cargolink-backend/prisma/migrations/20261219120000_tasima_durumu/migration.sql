-- CreateEnum
CREATE TYPE "TasimaDurumu" AS ENUM ('yukleme_bekleniyor', 'yukleniyor', 'tasima_basladi', 'yolda', 'teslimat_noktasinda', 'teslim_edildi');

-- AlterTable
ALTER TABLE "Ilan" ADD COLUMN "tasima_durumu" "TasimaDurumu" NOT NULL DEFAULT 'yukleme_bekleniyor',
ADD COLUMN "sapma_bildirim_tarihi" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TasimaOlayi" (
    "id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "durum" "TasimaDurumu" NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TasimaOlayi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TasimaOlayi_ilan_id_idx" ON "TasimaOlayi"("ilan_id");

-- AddForeignKey
ALTER TABLE "TasimaOlayi" ADD CONSTRAINT "TasimaOlayi_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
