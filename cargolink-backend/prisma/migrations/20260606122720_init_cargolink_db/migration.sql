-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('isveren', 'tasıyıcı', 'admin');

-- CreateEnum
CREATE TYPE "IlanDurumu" AS ENUM ('aktif', 'eslesme', 'tamamlandı', 'iptal');

-- CreateEnum
CREATE TYPE "TeklifDurumu" AS ENUM ('beklemede', 'kabul_edildi', 'reddedildi');

-- CreateTable
CREATE TABLE "Kullanici" (
    "id" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "soyad" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "sifre_hash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "telefon" TEXT NOT NULL,
    "telefon_dogrulandi" BOOLEAN NOT NULL DEFAULT false,
    "profil_foto" TEXT,
    "email_dogrulandı" BOOLEAN NOT NULL DEFAULT false,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "son_giris_tarihi" TIMESTAMP(3),
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Kullanici_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TasiyiciProfil" (
    "id" TEXT NOT NULL,
    "kullanici_id" TEXT NOT NULL,
    "kapasite_ton" DECIMAL(8,2) NOT NULL,
    "plaka" TEXT NOT NULL,
    "hizmet_belgesi" TEXT NOT NULL,
    "deneyim_yili" INTEGER NOT NULL DEFAULT 0,
    "sigorta_bitis" TIMESTAMP(3),
    "ortalama_puan" DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    "onaylandi" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TasiyiciProfil_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ilan" (
    "id" TEXT NOT NULL,
    "isveren_id" TEXT NOT NULL,
    "baslik" VARCHAR(200) NOT NULL,
    "aciklama" TEXT NOT NULL,
    "cikis_sehri" TEXT NOT NULL,
    "varis_sehri" TEXT NOT NULL,
    "yuk_turu" TEXT NOT NULL,
    "tonaj" DECIMAL(8,2) NOT NULL,
    "beklenen_fiyat" DECIMAL(12,2),
    "yukleme_tarihi" TIMESTAMP(3) NOT NULL,
    "teslim_tarihi" TIMESTAMP(3) NOT NULL,
    "acil_mi" BOOLEAN NOT NULL DEFAULT false,
    "esya_ozelligi" TEXT,
    "enlem" DOUBLE PRECISION,
    "boylam" DOUBLE PRECISION,
    "durum" "IlanDurumu" NOT NULL DEFAULT 'aktif',
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ilan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Teklif" (
    "id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "tasiyici_id" TEXT NOT NULL,
    "teklif_fiyat" DECIMAL(12,2) NOT NULL,
    "tahmini_sure" TEXT NOT NULL,
    "mesaj" TEXT NOT NULL,
    "durum" "TeklifDurumu" NOT NULL DEFAULT 'beklemede',
    "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Teklif_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FiyatTeklifLog" (
    "id" TEXT NOT NULL,
    "teklif_id" TEXT NOT NULL,
    "eski_fiyat" DECIMAL(12,2) NOT NULL,
    "yeni_fiyat" DECIMAL(12,2) NOT NULL,
    "digistirme_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FiyatTeklifLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Belge" (
    "id" TEXT NOT NULL,
    "tasiyici_profil_id" TEXT NOT NULL,
    "belge_turu" TEXT NOT NULL,
    "dosya_yolu" TEXT NOT NULL,
    "onay_durumu" BOOLEAN NOT NULL DEFAULT false,
    "yukleme_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Belge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mesaj" (
    "id" TEXT NOT NULL,
    "gonderen_id" TEXT NOT NULL,
    "alici_id" TEXT NOT NULL,
    "mesaj_metni" TEXT NOT NULL,
    "okundu" BOOLEAN NOT NULL DEFAULT false,
    "gonderim_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mesaj_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Favori" (
    "id" TEXT NOT NULL,
    "kullanici_id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "ekleme_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Favori_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IsGecmisi" (
    "id" TEXT NOT NULL,
    "kullanici_id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "tamamlama_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kazanc_bedel" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "IsGecmisi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AracKonum" (
    "id" TEXT NOT NULL,
    "tasiyici_profil_id" TEXT NOT NULL,
    "enlem" DOUBLE PRECISION NOT NULL,
    "boylam" DOUBLE PRECISION NOT NULL,
    "guncelleme_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AracKonum_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Anlasma" (
    "id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "teklif_id" TEXT NOT NULL,
    "anlasma_belgesi" TEXT,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Anlasma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bildirim" (
    "id" TEXT NOT NULL,
    "kullanici_id" TEXT NOT NULL,
    "tip" TEXT NOT NULL,
    "baslik" VARCHAR(200) NOT NULL,
    "mesaj" TEXT NOT NULL,
    "okundu" BOOLEAN NOT NULL DEFAULT false,
    "link" VARCHAR(255),
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bildirim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Degerlendirme" (
    "id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "degerlendiren_id" TEXT NOT NULL,
    "degerlendirilen_id" TEXT NOT NULL,
    "puan" SMALLINT NOT NULL,
    "yorum" TEXT,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Degerlendirme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SistemAyarlari" (
    "id" TEXT NOT NULL,
    "anahtar" TEXT NOT NULL,
    "deger" TEXT NOT NULL,
    "guncelleme" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SistemAyarlari_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Kullanici_email_key" ON "Kullanici"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Kullanici_telefon_key" ON "Kullanici"("telefon");

-- CreateIndex
CREATE UNIQUE INDEX "TasiyiciProfil_kullanici_id_key" ON "TasiyiciProfil"("kullanici_id");

-- CreateIndex
CREATE UNIQUE INDEX "TasiyiciProfil_plaka_key" ON "TasiyiciProfil"("plaka");

-- CreateIndex
CREATE UNIQUE INDEX "Favori_kullanici_id_ilan_id_key" ON "Favori"("kullanici_id", "ilan_id");

-- CreateIndex
CREATE UNIQUE INDEX "Degerlendirme_ilan_id_degerlendiren_id_key" ON "Degerlendirme"("ilan_id", "degerlendiren_id");

-- CreateIndex
CREATE UNIQUE INDEX "SistemAyarlari_anahtar_key" ON "SistemAyarlari"("anahtar");

-- AddForeignKey
ALTER TABLE "TasiyiciProfil" ADD CONSTRAINT "TasiyiciProfil_kullanici_id_fkey" FOREIGN KEY ("kullanici_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ilan" ADD CONSTRAINT "Ilan_isveren_id_fkey" FOREIGN KEY ("isveren_id") REFERENCES "Kullanici"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Teklif" ADD CONSTRAINT "Teklif_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Teklif" ADD CONSTRAINT "Teklif_tasiyici_id_fkey" FOREIGN KEY ("tasiyici_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiyatTeklifLog" ADD CONSTRAINT "FiyatTeklifLog_teklif_id_fkey" FOREIGN KEY ("teklif_id") REFERENCES "Teklif"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Belge" ADD CONSTRAINT "Belge_tasiyici_profil_id_fkey" FOREIGN KEY ("tasiyici_profil_id") REFERENCES "TasiyiciProfil"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mesaj" ADD CONSTRAINT "Mesaj_gonderen_id_fkey" FOREIGN KEY ("gonderen_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mesaj" ADD CONSTRAINT "Mesaj_alici_id_fkey" FOREIGN KEY ("alici_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favori" ADD CONSTRAINT "Favori_kullanici_id_fkey" FOREIGN KEY ("kullanici_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favori" ADD CONSTRAINT "Favori_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IsGecmisi" ADD CONSTRAINT "IsGecmisi_kullanici_id_fkey" FOREIGN KEY ("kullanici_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IsGecmisi" ADD CONSTRAINT "IsGecmisi_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AracKonum" ADD CONSTRAINT "AracKonum_tasiyici_profil_id_fkey" FOREIGN KEY ("tasiyici_profil_id") REFERENCES "TasiyiciProfil"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anlasma" ADD CONSTRAINT "Anlasma_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anlasma" ADD CONSTRAINT "Anlasma_teklif_id_fkey" FOREIGN KEY ("teklif_id") REFERENCES "Teklif"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bildirim" ADD CONSTRAINT "Bildirim_kullanici_id_fkey" FOREIGN KEY ("kullanici_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Degerlendirme" ADD CONSTRAINT "Degerlendirme_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Degerlendirme" ADD CONSTRAINT "Degerlendirme_degerlendiren_id_fkey" FOREIGN KEY ("degerlendiren_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Degerlendirme" ADD CONSTRAINT "Degerlendirme_degerlendirilen_id_fkey" FOREIGN KEY ("degerlendirilen_id") REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;
