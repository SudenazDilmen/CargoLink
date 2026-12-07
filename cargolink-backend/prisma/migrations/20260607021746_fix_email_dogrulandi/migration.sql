/*
  Warnings:

  - The values [Tır,Frigorifik_Tır,Tenteli_Tır] on the enum `AracTuru` will be removed. If these variants are still used in the database, this will fail.
  - The values [tamamlandı] on the enum `IlanDurumu` will be removed. If these variants are still used in the database, this will fail.
  - The values [tasıyıcı] on the enum `Rol` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `email_dogrulandı` on the `Kullanici` table. All the data in the column will be lost.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "AracTuru_new" AS ENUM ('Tir', 'Kamyonet', 'Kamyon', 'Frigorifik_Tir', 'Tenteli_Tir', 'Tanker', 'Lowbed');
ALTER TABLE "TasiyiciProfil" ALTER COLUMN "arac_turu" TYPE "AracTuru_new" USING ("arac_turu"::text::"AracTuru_new");
ALTER TYPE "AracTuru" RENAME TO "AracTuru_old";
ALTER TYPE "AracTuru_new" RENAME TO "AracTuru";
DROP TYPE "AracTuru_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "IlanDurumu_new" AS ENUM ('aktif', 'eslesme', 'tamamlandi', 'iptal');
ALTER TABLE "Ilan" ALTER COLUMN "durum" DROP DEFAULT;
ALTER TABLE "Ilan" ALTER COLUMN "durum" TYPE "IlanDurumu_new" USING ("durum"::text::"IlanDurumu_new");
ALTER TYPE "IlanDurumu" RENAME TO "IlanDurumu_old";
ALTER TYPE "IlanDurumu_new" RENAME TO "IlanDurumu";
DROP TYPE "IlanDurumu_old";
ALTER TABLE "Ilan" ALTER COLUMN "durum" SET DEFAULT 'aktif';
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "Rol_new" AS ENUM ('isveren', 'tasiyici', 'admin');
ALTER TABLE "Kullanici" ALTER COLUMN "rol" TYPE "Rol_new" USING ("rol"::text::"Rol_new");
ALTER TYPE "Rol" RENAME TO "Rol_old";
ALTER TYPE "Rol_new" RENAME TO "Rol";
DROP TYPE "Rol_old";
COMMIT;

-- AlterTable
ALTER TABLE "Kullanici" DROP COLUMN "email_dogrulandı",
ADD COLUMN     "email_dogrulandi" BOOLEAN NOT NULL DEFAULT false;
