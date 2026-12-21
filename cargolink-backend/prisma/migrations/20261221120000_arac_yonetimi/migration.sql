-- AlterTable
ALTER TABLE "Teklif" ADD COLUMN "arac_id" TEXT;
ALTER TABLE "AracKonum" ADD COLUMN "arac_id" TEXT;
ALTER TABLE "TasiyiciBelgesi" ADD COLUMN "arac_id" TEXT;

-- CreateIndex
CREATE INDEX "AracKonum_arac_id_guncelleme_tarihi_idx" ON "AracKonum"("arac_id", "guncelleme_tarihi");

-- AddForeignKey
ALTER TABLE "Teklif" ADD CONSTRAINT "Teklif_arac_id_fkey" FOREIGN KEY ("arac_id") REFERENCES "Arac"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AracKonum" ADD CONSTRAINT "AracKonum_arac_id_fkey" FOREIGN KEY ("arac_id") REFERENCES "Arac"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_arac_id_fkey" FOREIGN KEY ("arac_id") REFERENCES "Arac"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================
-- VERİ TAŞIMA (hiçbir veri silinmez)
-- ============================================================

-- Aşama 1 sonrası açılan tekliflerde sirket_id boş kalmış olabilir: üyelikten doldur
UPDATE "Teklif" t SET "sirket_id" = su."sirket_id"
FROM "SirketUyesi" su
WHERE su."kullanici_id" = t."tasiyici_id" AND t."sirket_id" IS NULL;

-- Araç belgeleri (ruhsat, trafik sigortası, muayene) artık araç başınadır: şirketin ilk aracına bağla
UPDATE "TasiyiciBelgesi" tb SET "arac_id" = (
  SELECT a."id" FROM "Arac" a WHERE a."sirket_id" = tb."sirket_id" ORDER BY a."olusturma_tarihi" ASC, a."id" ASC LIMIT 1
)
WHERE tb."arac_id" IS NULL
  AND tb."sirket_id" IS NOT NULL
  AND tb."belge_turu" IN ('arac_ruhsati', 'trafik_sigortasi', 'arac_muayene');

-- Konum kayıtlarını taşıyıcının ilk aracına bağla
UPDATE "AracKonum" ak SET "arac_id" = (
  SELECT a."id" FROM "Arac" a
  JOIN "SirketUyesi" su ON su."sirket_id" = a."sirket_id"
  JOIN "TasiyiciProfil" tp ON tp."kullanici_id" = su."kullanici_id"
  WHERE tp."id" = ak."tasiyici_profil_id"
  ORDER BY a."olusturma_tarihi" ASC, a."id" ASC LIMIT 1
)
WHERE ak."arac_id" IS NULL;

-- Kabul edilmiş tekliflerde, şirketin tek bir aracı varsa o araç atanmış sayılır
UPDATE "Teklif" t SET "arac_id" = (
  SELECT a."id" FROM "Arac" a WHERE a."sirket_id" = t."sirket_id" LIMIT 1
)
WHERE t."arac_id" IS NULL
  AND t."durum" = 'kabul_edildi'
  AND t."sirket_id" IS NOT NULL
  AND (SELECT COUNT(*) FROM "Arac" a WHERE a."sirket_id" = t."sirket_id") = 1;
