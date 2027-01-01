-- Taşıyıcı profili: taşınan yük türleri, hakkında metni; araç fotoğrafları
ALTER TABLE "Sirket" ADD COLUMN "yuk_turleri" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Sirket" ADD COLUMN "hakkinda" VARCHAR(1000);

CREATE TABLE "AracFoto" (
    "id" TEXT NOT NULL,
    "arac_id" TEXT NOT NULL,
    "dosya_yolu" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "boyut" INTEGER NOT NULL,
    "yukleyen_id" TEXT,
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AracFoto_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AracFoto_arac_id_idx" ON "AracFoto"("arac_id");
ALTER TABLE "AracFoto" ADD CONSTRAINT "AracFoto_arac_id_fkey" FOREIGN KEY ("arac_id") REFERENCES "Arac"("id") ON DELETE CASCADE ON UPDATE CASCADE;
