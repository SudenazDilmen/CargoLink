-- Aşama 5b: teklif / mesaj / ödeme şirkete bağlanır (eklemeli; mevcut kayıtlar geriye dönük doldurulur)

ALTER TABLE "Mesaj" ADD COLUMN "sirket_id" TEXT, ADD COLUMN "yazan_id" TEXT;
ALTER TABLE "Odeme" ADD COLUMN "sirket_id" TEXT;

ALTER TABLE "Mesaj" ADD CONSTRAINT "Mesaj_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Mesaj" ADD CONSTRAINT "Mesaj_yazan_id_fkey" FOREIGN KEY ("yazan_id") REFERENCES "Kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Odeme" ADD CONSTRAINT "Odeme_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Geriye dönük: ödeme şirketi = kabul edilen teklifin şirketi
UPDATE "Odeme" o SET "sirket_id" = t."sirket_id" FROM "Teklif" t WHERE t."id" = o."teklif_id";

-- Geriye dönük: sohbetin taşıyıcı tarafı şirketi = ilan + taşıyıcı çiftinin teklifindeki şirket; yazan = gönderen
UPDATE "Mesaj" m SET "sirket_id" = t."sirket_id"
FROM "Teklif" t
WHERE m."ilan_id" = t."ilan_id" AND t."sirket_id" IS NOT NULL AND t."tasiyici_id" IN (m."gonderen_id", m."alici_id");
UPDATE "Mesaj" SET "yazan_id" = "gonderen_id" WHERE "yazan_id" IS NULL;

CREATE INDEX "Mesaj_sirket_id_idx" ON "Mesaj"("sirket_id");

-- Bir şirket bir ilana tek teklif verir. Eski veride çakışma varsa kısıt atlanır (yalnızca bildirim); uygulama yine denetler.
DO $$ BEGIN
  CREATE UNIQUE INDEX "Teklif_ilan_id_sirket_id_key" ON "Teklif"("ilan_id", "sirket_id");
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Aynı şirketten aynı ilana birden çok eski teklif var; tekillik kısıtı eklenmedi: %', SQLERRM;
END $$;
