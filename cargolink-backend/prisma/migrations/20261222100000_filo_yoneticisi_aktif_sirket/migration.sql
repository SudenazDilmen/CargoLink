-- Aşama 5a: Filo yöneticisi şirket rolü ve aktif şirket seçimi (eklemeli, mevcut veriye dokunmaz)
ALTER TYPE "SirketRolu" ADD VALUE IF NOT EXISTS 'filo_yoneticisi';
ALTER TABLE "Kullanici" ADD COLUMN "aktif_sirket_id" TEXT;
