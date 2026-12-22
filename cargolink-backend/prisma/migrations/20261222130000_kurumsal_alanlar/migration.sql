-- Aşama 5c: şirket / araç / sürücü alan genişletmeleri (yalnızca eklemeli, varsayılanlı)
ALTER TABLE "Sirket" ADD COLUMN "eposta" VARCHAR(254), ADD COLUMN "sehir" VARCHAR(100);
ALTER TABLE "Arac" ADD COLUMN "marka" VARCHAR(60), ADD COLUMN "model_yili" INTEGER, ADD COLUMN "notlar" VARCHAR(500);
ALTER TABLE "SirketUyesi" ADD COLUMN "ehliyet_sinifi" VARCHAR(10), ADD COLUMN "ehliyet_gecerlilik" TIMESTAMP(3), ADD COLUMN "musait" BOOLEAN NOT NULL DEFAULT true;
