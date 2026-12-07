-- CreateEnum
CREATE TYPE "OdemeDurumu" AS ENUM ('emanette', 'serbest_birakildi');

-- CreateTable
CREATE TABLE "Odeme" (
    "id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "teklif_id" TEXT NOT NULL,
    "isveren_id" TEXT NOT NULL,
    "tasiyici_id" TEXT NOT NULL,
    "tutar" DECIMAL(12,2) NOT NULL,
    "durum" "OdemeDurumu" NOT NULL DEFAULT 'emanette',
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serbest_tarihi" TIMESTAMP(3),

    CONSTRAINT "Odeme_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Odeme_ilan_id_key" ON "Odeme"("ilan_id");

-- CreateIndex
CREATE UNIQUE INDEX "Odeme_teklif_id_key" ON "Odeme"("teklif_id");

-- AddForeignKey
ALTER TABLE "Odeme" ADD CONSTRAINT "Odeme_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Odeme" ADD CONSTRAINT "Odeme_teklif_id_fkey" FOREIGN KEY ("teklif_id") REFERENCES "Teklif"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Odeme" ADD CONSTRAINT "Odeme_isveren_id_fkey" FOREIGN KEY ("isveren_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Odeme" ADD CONSTRAINT "Odeme_tasiyici_id_fkey" FOREIGN KEY ("tasiyici_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
