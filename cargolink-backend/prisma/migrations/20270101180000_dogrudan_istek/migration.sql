-- Doğrudan iş isteği modeli: işveren ilan yayınlamaz, seçtiği taşıyıcıya istek gönderir.
-- Taşıyıcı isteği kabul edince durum "tasiyici_onayladi" olur; işverenin son onayından sonra iş başlar.
ALTER TYPE "TeklifDurumu" ADD VALUE IF NOT EXISTS 'tasiyici_onayladi';

ALTER TABLE "Ilan" ADD COLUMN "hedef_sirket_id" TEXT;
ALTER TABLE "Ilan" ADD CONSTRAINT "Ilan_hedef_sirket_id_fkey" FOREIGN KEY ("hedef_sirket_id") REFERENCES "Sirket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Ilan_hedef_sirket_id_idx" ON "Ilan"("hedef_sirket_id");

-- Araç arıza kontrol bilgisi (taşıyıcının beyanı)
ALTER TABLE "Arac" ADD COLUMN "ariza_var" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Arac" ADD COLUMN "ariza_notu" VARCHAR(500);
ALTER TABLE "Arac" ADD COLUMN "son_kontrol_tarihi" TIMESTAMP(3);
