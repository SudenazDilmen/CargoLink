-- AlterTable
ALTER TABLE "Teklif" ADD COLUMN "surucu_id" TEXT;

-- CreateTable
CREATE TABLE "SirketDavet" (
    "id" TEXT NOT NULL,
    "sirket_id" TEXT NOT NULL,
    "kod" VARCHAR(20) NOT NULL,
    "rol" "SirketRolu" NOT NULL,
    "olusturan_id" TEXT NOT NULL,
    "son_kullanma" TIMESTAMP(3) NOT NULL,
    "kullanan_id" TEXT,
    "kullanim_tarihi" TIMESTAMP(3),
    "iptal" BOOLEAN NOT NULL DEFAULT false,
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SirketDavet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SirketDavet_kod_key" ON "SirketDavet"("kod");

-- CreateIndex
CREATE INDEX "SirketDavet_sirket_id_idx" ON "SirketDavet"("sirket_id");

-- AddForeignKey
ALTER TABLE "Teklif" ADD CONSTRAINT "Teklif_surucu_id_fkey" FOREIGN KEY ("surucu_id") REFERENCES "Kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SirketDavet" ADD CONSTRAINT "SirketDavet_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
