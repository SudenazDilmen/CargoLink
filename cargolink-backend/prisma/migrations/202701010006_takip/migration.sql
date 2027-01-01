ALTER TABLE "Mesaj"
  ADD COLUMN "gorusme_id" TEXT REFERENCES "Gorusme"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD COLUMN "takip" TEXT,
  ADD CONSTRAINT "Mesaj_takip_kaynagi" CHECK (
    ("gorusme_id" IS NULL AND "takip" IS NULL)
    OR ("gorusme_id" IS NOT NULL AND "ilan_id" IS NULL AND
      ("takip" IS NULL OR "takip" IN ('yukleme','yolda','teslim_bildirimi','gecikme')))
  );
CREATE INDEX "Mesaj_gorusme_id_gonderim_tarihi_idx" ON "Mesaj"("gorusme_id","gonderim_tarihi");
CREATE UNIQUE INDEX "Mesaj_tek_asama" ON "Mesaj"("gorusme_id","takip")
  WHERE "takip" IN ('yukleme','yolda','teslim_bildirimi');
