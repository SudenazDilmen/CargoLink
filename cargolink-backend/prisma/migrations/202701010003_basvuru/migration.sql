CREATE TYPE "BasvuruDurumu" AS ENUM ('eksik_belge','erisim_yok','beklemede','hata','dogrulandi');
CREATE TABLE "TasiyiciBasvuru" (
  "kullaniciId" TEXT PRIMARY KEY REFERENCES "Kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "kapsam" TEXT NOT NULL,
  "durum" "BasvuruDurumu" NOT NULL,
  "eksikler" TEXT[] NOT NULL,
  "ozelVeri" TEXT NOT NULL,
  "guncellendi" TIMESTAMP(3) NOT NULL,
  "dogrulamaTarihi" TIMESTAMP(3)
);
