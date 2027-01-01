-- CreateTable
CREATE TABLE "Sirket" (
    "id" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "tanitim" TEXT NOT NULL,
    "belgeler" JSONB NOT NULL,

    CONSTRAINT "Sirket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FiloArac" (
    "plaka" TEXT NOT NULL,
    "sahip" TEXT NOT NULL,
    "tur" "AracTuru" NOT NULL,
    "ton" DOUBLE PRECISION NOT NULL,
    "sehir" TEXT NOT NULL,
    "ozellik" TEXT NOT NULL,
    "fotograflar" TEXT[],
    "konumTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FiloArac_pkey" PRIMARY KEY ("plaka")
);

-- CreateTable
CREATE TABLE "Gorusme" (
    "id" TEXT NOT NULL,
    "isveren" TEXT NOT NULL,
    "tasiyici" TEXT NOT NULL,
    "plaka" TEXT NOT NULL,
    "cikis" TEXT NOT NULL,
    "varis" TEXT NOT NULL,
    "bas" TEXT NOT NULL,
    "son" TEXT NOT NULL,
    "tur" "AracTuru" NOT NULL,
    "ton" DOUBLE PRECISION NOT NULL,
    "yuk" TEXT NOT NULL,
    "durum" TEXT NOT NULL DEFAULT 'acik',
    "fiyatlar" JSONB NOT NULL DEFAULT '[]',
    "puan" INTEGER,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Gorusme_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FiloArac_sahip_idx" ON "FiloArac"("sahip");

-- CreateIndex
CREATE INDEX "Gorusme_tasiyici_plaka_durum_idx" ON "Gorusme"("tasiyici", "plaka", "durum");

-- CreateIndex
CREATE INDEX "Gorusme_isveren_idx" ON "Gorusme"("isveren");

-- AddForeignKey
ALTER TABLE "FiloArac" ADD CONSTRAINT "FiloArac_sahip_fkey" FOREIGN KEY ("sahip") REFERENCES "Sirket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

