-- AlterTable
ALTER TABLE "Mesaj" ADD COLUMN     "ilan_id" TEXT;

-- CreateIndex
CREATE INDEX "Mesaj_ilan_id_gonderim_tarihi_idx" ON "Mesaj"("ilan_id", "gonderim_tarihi");

-- AddForeignKey
ALTER TABLE "Mesaj" ADD CONSTRAINT "Mesaj_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
