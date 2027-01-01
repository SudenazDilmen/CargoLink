ALTER TABLE "Gorusme"
  ADD COLUMN "testTutar" DECIMAL(12,2),
  ADD COLUMN "testHavuzTarihi" TIMESTAMP(3),
  ADD COLUMN "testAktarimTarihi" TIMESTAMP(3),
  ADD CONSTRAINT "Gorusme_test_havuzu" CHECK (
    ("testTutar" IS NULL AND "testHavuzTarihi" IS NULL AND "testAktarimTarihi" IS NULL)
    OR ("testTutar" IS NOT NULL AND "testTutar" > 0 AND "testHavuzTarihi" IS NOT NULL AND (
      ("durum" = 'anlasma' AND "testAktarimTarihi" IS NULL)
      OR ("durum" = 'teslim' AND "testAktarimTarihi" IS NOT NULL)
    ))
  );
