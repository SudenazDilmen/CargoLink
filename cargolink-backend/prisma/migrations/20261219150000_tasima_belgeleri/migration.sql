-- CreateEnum
CREATE TYPE "BelgeTuru" AS ENUM ('sevk_irsaliyesi', 'fatura', 'tasima_sozlesmesi', 'teslim_tutanagi', 'cmr', 'arac_ruhsati', 'surucu_ehliyeti', 'src_belgesi', 'psikoteknik', 'yetki_belgesi', 'trafik_sigortasi', 'arac_muayene', 'gumruk_beyannamesi', 'tir_karnesi', 'mensei_sahadetnamesi', 'atr_eur1');

-- CreateEnum
CREATE TYPE "BelgeDurumu" AS ENUM ('beklemede', 'onaylandi', 'reddedildi');

-- AlterTable
ALTER TABLE "Ilan" ADD COLUMN "uluslararasi" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "TasimaBelgesi" (
    "id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "yukleyen_id" TEXT NOT NULL,
    "belge_turu" "BelgeTuru" NOT NULL,
    "dosya_adi" VARCHAR(255) NOT NULL,
    "dosya_yolu" VARCHAR(255) NOT NULL,
    "mime" VARCHAR(100) NOT NULL,
    "boyut" INTEGER NOT NULL,
    "gecerlilik_tarihi" TIMESTAMP(3),
    "durum" "BelgeDurumu" NOT NULL DEFAULT 'beklemede',
    "red_aciklamasi" TEXT,
    "inceleyen_id" TEXT,
    "inceleme_tarihi" TIMESTAMP(3),
    "on_kontrol" JSONB,
    "sure_uyarisi_gonderildi" BOOLEAN NOT NULL DEFAULT false,
    "yuklenme_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TasimaBelgesi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TasimaBelgesi_ilan_id_idx" ON "TasimaBelgesi"("ilan_id");

-- CreateIndex
CREATE INDEX "TasimaBelgesi_durum_idx" ON "TasimaBelgesi"("durum");

-- AddForeignKey
ALTER TABLE "TasimaBelgesi" ADD CONSTRAINT "TasimaBelgesi_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TasimaBelgesi" ADD CONSTRAINT "TasimaBelgesi_yukleyen_id_fkey" FOREIGN KEY ("yukleyen_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
