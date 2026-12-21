-- Aşama 4b: merkezi belge kaydı. İş evrakları (TasimaBelgesi) ve taşıyıcı belgeleri (TasiyiciBelgesi) tek tabloda birleşir.
-- Fiziksel tablo "TasiyiciBelgesi" kalır (Prisma modeli artık "Belge"). Eski "TasimaBelgesi" tablosu YEDEK olarak durur, silinmez.

-- 1) Hiç kullanılmayan eski "Belge" tablosu: boş olduğu doğrulanmadan kaldırılmaz
DO $$
BEGIN
  IF (SELECT count(*) FROM "Belge") > 0 THEN
    RAISE EXCEPTION 'Eski "Belge" tablosu boş değil; migration durduruldu. Verileri kontrol edin.';
  END IF;
END $$;
DROP TABLE "Belge";

-- 2) Yeni alanlar
CREATE TYPE "BelgeKapsami" AS ENUM ('ilan', 'sirket', 'arac', 'kisi');

ALTER TABLE "TasiyiciBelgesi"
  ADD COLUMN "ilan_id" TEXT,
  ADD COLUMN "yukleyen_id" TEXT,
  ADD COLUMN "kapsam" "BelgeKapsami",
  ADD COLUMN "surum_no" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "TasiyiciBelgesi" ALTER COLUMN "tasiyici_profil_id" DROP NOT NULL;
ALTER TABLE "TasiyiciBelgesi" ALTER COLUMN "dosya_hash" DROP NOT NULL;

-- 3) Mevcut taşıyıcı belgelerinin kapsamı
UPDATE "TasiyiciBelgesi" SET "kapsam" = CASE
  WHEN "arac_id" IS NOT NULL THEN 'arac'::"BelgeKapsami"
  WHEN "kullanici_id" IS NOT NULL THEN 'kisi'::"BelgeKapsami"
  WHEN "sirket_id" IS NOT NULL THEN 'sirket'::"BelgeKapsami"
  ELSE 'kisi'::"BelgeKapsami" END;
-- Sahibi belli olmayan kişisel belgelerin sahibi: taşıyıcı profilinin kullanıcısı
UPDATE "TasiyiciBelgesi" b SET "kullanici_id" = p."kullanici_id"
  FROM "TasiyiciProfil" p
  WHERE b."kapsam" = 'kisi' AND b."kullanici_id" IS NULL AND p."id" = b."tasiyici_profil_id";
-- Yükleyen: geçmişte kaydedilmemişti; kişisel belgede sahibi, diğerlerinde hesap sahibi kabul edilir (yaklaşık)
UPDATE "TasiyiciBelgesi" b SET "yukleyen_id" = COALESCE(b."kullanici_id", p."kullanici_id")
  FROM "TasiyiciProfil" p WHERE p."id" = b."tasiyici_profil_id";

-- 4) İş evrakları aynı tabloya taşınır (kimlikler korunur; mevcut bağlantılar bozulmaz)
INSERT INTO "TasiyiciBelgesi" ("id", "kapsam", "ilan_id", "yukleyen_id", "belge_turu", "dosya_adi", "dosya_yolu", "mime", "boyut",
  "dosya_hash", "gecerlilik_tarihi", "durum", "red_aciklamasi", "inceleyen_id", "inceleme_tarihi", "on_kontrol",
  "sure_uyarisi_gonderildi", "yuklenme_tarihi")
SELECT "id", 'ilan'::"BelgeKapsami", "ilan_id", "yukleyen_id", "belge_turu", "dosya_adi", "dosya_yolu", "mime", "boyut",
  "dosya_hash", "gecerlilik_tarihi", "durum", "red_aciklamasi", "inceleyen_id", "inceleme_tarihi", "on_kontrol",
  "sure_uyarisi_gonderildi", "yuklenme_tarihi"
FROM "TasimaBelgesi";

ALTER TABLE "TasiyiciBelgesi" ALTER COLUMN "kapsam" SET NOT NULL;

-- 5) Sürüm numaraları: aynı sahip + tür içinde yüklenme sırasına göre
UPDATE "TasiyiciBelgesi" b SET "surum_no" = s.rn
FROM (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "kapsam", COALESCE("ilan_id", "arac_id", "kullanici_id", "sirket_id"), "belge_turu"
    ORDER BY "yuklenme_tarihi", "id") AS rn
  FROM "TasiyiciBelgesi"
) s WHERE s."id" = b."id";

-- 6) İlişkiler ve dizinler
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_yukleyen_id_fkey" FOREIGN KEY ("yukleyen_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "TasiyiciBelgesi_ilan_id_idx" ON "TasiyiciBelgesi"("ilan_id");
CREATE INDEX "TasiyiciBelgesi_kapsam_idx" ON "TasiyiciBelgesi"("kapsam");

-- 7) Tutarlılık kuralı: kapsama göre sahibi alan dolu olmalı. Yeni kayıtlar için hemen geçerlidir;
-- mevcut kayıtlar uyumluysa doğrulanır, değilse yalnızca uyarı verilir (veri bozulmaz, migration durmaz).
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "Belge_sahip_tutarli" CHECK (
  ("kapsam" = 'ilan' AND "ilan_id" IS NOT NULL) OR
  ("kapsam" = 'arac' AND "arac_id" IS NOT NULL) OR
  ("kapsam" = 'kisi' AND "kullanici_id" IS NOT NULL) OR
  ("kapsam" = 'sirket' AND "sirket_id" IS NOT NULL)
) NOT VALID;
DO $$
BEGIN
  ALTER TABLE "TasiyiciBelgesi" VALIDATE CONSTRAINT "Belge_sahip_tutarli";
EXCEPTION WHEN check_violation THEN
  RAISE NOTICE 'Belge_sahip_tutarli: bazı eski kayıtlar kurala uymuyor; kural yeni kayıtlar için geçerli.';
END $$;
