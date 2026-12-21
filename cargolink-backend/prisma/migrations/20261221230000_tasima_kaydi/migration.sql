-- Aşama 3: taşıma (Shipment), atama geçmişi ve konum izi. Yalnızca EKLER; mevcut sütunlar ve tablolar korunur.
CREATE TABLE "Tasima" (
    "id" TEXT NOT NULL,
    "ilan_id" TEXT NOT NULL,
    "teklif_id" TEXT NOT NULL,
    "sirket_id" TEXT,
    "durum" "TasimaDurumu" NOT NULL DEFAULT 'yukleme_bekleniyor',
    "baslangic_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "teslim_tarihi" TIMESTAMP(3),
    CONSTRAINT "Tasima_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TasimaAtamasi" (
    "id" TEXT NOT NULL,
    "tasima_id" TEXT NOT NULL,
    "arac_id" TEXT,
    "surucu_id" TEXT,
    "atayan_id" TEXT,
    "baslangic" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bitis" TIMESTAMP(3),
    "neden" TEXT,
    CONSTRAINT "TasimaAtamasi_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KonumKaydi" (
    "id" TEXT NOT NULL,
    "tasima_id" TEXT NOT NULL,
    "arac_id" TEXT,
    "enlem" DOUBLE PRECISION NOT NULL,
    "boylam" DOUBLE PRECISION NOT NULL,
    "zaman" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KonumKaydi_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Tasima_ilan_id_key" ON "Tasima"("ilan_id");
CREATE UNIQUE INDEX "Tasima_teklif_id_key" ON "Tasima"("teklif_id");
CREATE INDEX "Tasima_sirket_id_idx" ON "Tasima"("sirket_id");
CREATE INDEX "TasimaAtamasi_tasima_id_bitis_idx" ON "TasimaAtamasi"("tasima_id", "bitis");
CREATE INDEX "KonumKaydi_tasima_id_zaman_idx" ON "KonumKaydi"("tasima_id", "zaman");

ALTER TABLE "Tasima" ADD CONSTRAINT "Tasima_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Tasima" ADD CONSTRAINT "Tasima_teklif_id_fkey" FOREIGN KEY ("teklif_id") REFERENCES "Teklif"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Tasima" ADD CONSTRAINT "Tasima_sirket_id_fkey" FOREIGN KEY ("sirket_id") REFERENCES "Sirket"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TasimaAtamasi" ADD CONSTRAINT "TasimaAtamasi_tasima_id_fkey" FOREIGN KEY ("tasima_id") REFERENCES "Tasima"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TasimaAtamasi" ADD CONSTRAINT "TasimaAtamasi_arac_id_fkey" FOREIGN KEY ("arac_id") REFERENCES "Arac"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TasimaAtamasi" ADD CONSTRAINT "TasimaAtamasi_surucu_id_fkey" FOREIGN KEY ("surucu_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TasimaAtamasi" ADD CONSTRAINT "TasimaAtamasi_atayan_id_fkey" FOREIGN KEY ("atayan_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KonumKaydi" ADD CONSTRAINT "KonumKaydi_tasima_id_fkey" FOREIGN KEY ("tasima_id") REFERENCES "Tasima"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KonumKaydi" ADD CONSTRAINT "KonumKaydi_arac_id_fkey" FOREIGN KEY ("arac_id") REFERENCES "Arac"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Geriye dönük doldurma: her kabul edilmiş teklif için bir taşıma kaydı.
-- Kabul anı veritabanında ayrı tutulmadığı için başlangıç olarak teklif tarihi kullanılır (yaklaşık).
INSERT INTO "Tasima" ("id", "ilan_id", "teklif_id", "sirket_id", "durum", "baslangic_tarihi", "teslim_tarihi")
SELECT gen_random_uuid()::text, t."ilan_id", t."id", t."sirket_id", i."tasima_durumu", t."olusturma_tarihi",
       CASE WHEN i."tasima_durumu" = 'teslim_edildi'
            THEN (SELECT max(o."tarih") FROM "TasimaOlayi" o WHERE o."ilan_id" = i."id" AND o."durum" = 'teslim_edildi')
            ELSE NULL END
FROM "Teklif" t JOIN "Ilan" i ON i."id" = t."ilan_id"
WHERE t."durum" = 'kabul_edildi';

-- Mevcut araç/sürücü atamaları ilk atama kaydı olur (geçmiş bilinmiyor; yalnızca güncel durum aktarılır).
INSERT INTO "TasimaAtamasi" ("id", "tasima_id", "arac_id", "surucu_id", "baslangic")
SELECT gen_random_uuid()::text, ts."id", t."arac_id", t."surucu_id", ts."baslangic_tarihi"
FROM "Tasima" ts JOIN "Teklif" t ON t."id" = ts."teklif_id"
WHERE t."arac_id" IS NOT NULL OR t."surucu_id" IS NOT NULL;

-- Atanmış araçların mevcut konum satırları, taşımanın konum izine ilk noktalar olarak kopyalanır.
INSERT INTO "KonumKaydi" ("id", "tasima_id", "arac_id", "enlem", "boylam", "zaman")
SELECT gen_random_uuid()::text, ts."id", k."arac_id", k."enlem", k."boylam", k."guncelleme_tarihi"
FROM "AracKonum" k
JOIN "Teklif" t ON t."arac_id" = k."arac_id" AND t."durum" = 'kabul_edildi'
JOIN "Tasima" ts ON ts."teklif_id" = t."id"
WHERE k."arac_id" IS NOT NULL AND k."guncelleme_tarihi" >= ts."baslangic_tarihi";
