-- Teklif belgeleri (kapsam = teklif) belge sahipliği kuralına eklenir.
-- Ayrı migration: yeni enum değeri önceki migration'ın transaction'ı bittikten sonra kullanılabilir.
ALTER TABLE "TasiyiciBelgesi" DROP CONSTRAINT "Belge_sahip_tutarli";
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "Belge_sahip_tutarli" CHECK (
  ("kapsam" = 'ilan' AND "ilan_id" IS NOT NULL) OR
  ("kapsam" = 'arac' AND "arac_id" IS NOT NULL) OR
  ("kapsam" = 'kisi' AND "kullanici_id" IS NOT NULL) OR
  ("kapsam" = 'sirket' AND "sirket_id" IS NOT NULL) OR
  ("kapsam" = 'teklif' AND "ilan_id" IS NOT NULL AND "sirket_id" IS NOT NULL)
) NOT VALID;
DO $$
BEGIN
  ALTER TABLE "TasiyiciBelgesi" VALIDATE CONSTRAINT "Belge_sahip_tutarli";
EXCEPTION WHEN check_violation THEN
  RAISE NOTICE 'Belge_sahip_tutarli: bazı eski kayıtlar kurala uymuyor; kural yeni kayıtlar için geçerli.';
END $$;
