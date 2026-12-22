-- Aşama 6c: değerlendirme şirkete bağlanır (kurumsal taşıyıcıda itibar şirkette birikir). Yalnızca eklemeli + geriye dönük doldurma.
ALTER TABLE "Degerlendirme" ADD COLUMN "sirket_id" TEXT;
CREATE INDEX "Degerlendirme_sirket_id_idx" ON "Degerlendirme"("sirket_id");
ALTER TABLE "Degerlendirme" ADD CONSTRAINT "Degerlendirme_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Eski değerlendirmeler: taşıyıcı tarafı değerlendirildiyse, kabul edilen teklifin şirketine bağla
UPDATE "Degerlendirme" d SET "sirket_id" = t."sirket_id"
FROM "Teklif" t
WHERE t."ilan_id" = d."ilan_id" AND t."durum" = 'kabul_edildi' AND t."tasiyici_id" = d."degerlendirilen_id" AND t."sirket_id" IS NOT NULL;

-- Şirket ortalamaları yeniden hesaplanır
UPDATE "Sirket" s SET "ortalama_puan" = ROUND(x.ort::numeric, 2)
FROM (SELECT "sirket_id", AVG("puan") AS ort FROM "Degerlendirme" WHERE "sirket_id" IS NOT NULL GROUP BY "sirket_id") x
WHERE s."id" = x."sirket_id";
