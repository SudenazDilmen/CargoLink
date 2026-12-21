-- Aşama 4c: belge geçmişi, sorumlu kişi, süre uyarı seviyesi ve bildirim tekrar önleme.

ALTER TABLE "TasiyiciBelgesi"
  ADD COLUMN "sorumlu_id" TEXT,
  ADD COLUMN "sure_uyari_seviyesi" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "guncel_surum" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "yerine_gecen_id" TEXT;

ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_sorumlu_id_fkey" FOREIGN KEY ("sorumlu_id") REFERENCES "Kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "TasiyiciBelgesi_sorumlu_id_idx" ON "TasiyiciBelgesi"("sorumlu_id");

-- Mevcut uyarı bayrağı yeni seviyeye taşınır (daha önce bildirilmiş belge tekrar bildirilmesin)
UPDATE "TasiyiciBelgesi" SET "sure_uyari_seviyesi" = 1 WHERE "sure_uyarisi_gonderildi" = true;

-- Güncel sürüm: aynı sahip + tür içinde en yüksek sürüm numarası
UPDATE "TasiyiciBelgesi" b SET "guncel_surum" = (s.sira = 1)
FROM (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "kapsam", COALESCE("ilan_id", "arac_id", "kullanici_id", "sirket_id"), "belge_turu"
    ORDER BY "surum_no" DESC, "yuklenme_tarihi" DESC) AS sira
  FROM "TasiyiciBelgesi"
) s WHERE s."id" = b."id";

-- Yerine geçen sürüm: aynı grupta daha yeni bir ONAYLI sürüm varsa eski onaylı sürümler artık geçerli sayılmaz
UPDATE "TasiyiciBelgesi" b SET "yerine_gecen_id" = s."yeni_id"
FROM (
  SELECT "id", FIRST_VALUE("id") OVER (
    PARTITION BY "kapsam", COALESCE("ilan_id", "arac_id", "kullanici_id", "sirket_id"), "belge_turu"
    ORDER BY "surum_no" DESC) AS "yeni_id"
  FROM "TasiyiciBelgesi" WHERE "durum" = 'onaylandi'
) s WHERE s."id" = b."id" AND s."id" <> s."yeni_id" AND b."durum" = 'onaylandi';

-- Bildirim tekrar önleme: aynı kullanıcıya aynı anahtarla ikinci bildirim açılmaz (anahtarı boş olanlar etkilenmez)
ALTER TABLE "Bildirim" ADD COLUMN "tekrar_anahtari" TEXT;
CREATE UNIQUE INDEX "Bildirim_kullanici_id_tekrar_anahtari_key" ON "Bildirim"("kullanici_id", "tekrar_anahtari");

-- İnceleyen (onaylayan) yönetici artık gerçek bir ilişki. Eski kayıtlarda geçersiz kimlik varsa doğrulama atlanır (yalnızca bildirim).
ALTER TABLE "TasiyiciBelgesi" ADD CONSTRAINT "TasiyiciBelgesi_inceleyen_id_fkey"
  FOREIGN KEY ("inceleyen_id") REFERENCES "Kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;
DO $$ BEGIN
  ALTER TABLE "TasiyiciBelgesi" VALIDATE CONSTRAINT "TasiyiciBelgesi_inceleyen_id_fkey";
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'inceleyen_id için geçersiz eski kayıtlar var; kısıt yeni kayıtlar için aktif, eskiler doğrulanmadı: %', SQLERRM;
END $$;
