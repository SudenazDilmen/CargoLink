-- Aşama 6b: iş iptali ve (simüle) emanet iadesi. Yalnızca eklemeli.
ALTER TYPE "OdemeDurumu" ADD VALUE 'iade_edildi';
ALTER TYPE "OdemeDurumu" ADD VALUE 'kismi_iade';

CREATE TYPE "IptalTalepDurumu" AS ENUM ('beklemede', 'onaylandi', 'reddedildi', 'geri_cekildi');
CREATE TYPE "IptalTarafi" AS ENUM ('isveren', 'tasiyici');

ALTER TABLE "Odeme" ADD COLUMN "iade_tutari" DECIMAL(12,2), ADD COLUMN "iade_tarihi" TIMESTAMP(3);
ALTER TABLE "Tasima" ADD COLUMN "iptal_tarihi" TIMESTAMP(3);

CREATE TABLE "IptalTalebi" (
  "id" TEXT NOT NULL,
  "ilan_id" TEXT NOT NULL,
  "talep_eden_id" TEXT NOT NULL,
  "taraf" "IptalTarafi" NOT NULL,
  "neden" VARCHAR(500) NOT NULL,
  "asama" "TasimaDurumu" NOT NULL,
  "iade_tutari" DECIMAL(12,2),
  "durum" "IptalTalepDurumu" NOT NULL DEFAULT 'beklemede',
  "yanitlayan_id" TEXT,
  "yanit_notu" VARCHAR(500),
  "yanit_tarihi" TIMESTAMP(3),
  "olusturma_tarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IptalTalebi_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "IptalTalebi_ilan_id_durum_idx" ON "IptalTalebi"("ilan_id", "durum");
ALTER TABLE "IptalTalebi" ADD CONSTRAINT "IptalTalebi_ilan_id_fkey" FOREIGN KEY ("ilan_id") REFERENCES "Ilan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IptalTalebi" ADD CONSTRAINT "IptalTalebi_talep_eden_id_fkey" FOREIGN KEY ("talep_eden_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IptalTalebi" ADD CONSTRAINT "IptalTalebi_yanitlayan_id_fkey" FOREIGN KEY ("yanitlayan_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
