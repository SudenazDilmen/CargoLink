/*
  Warnings:

  - Added the required column `arac_turu` to the `TasiyiciProfil` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "AracTuru" AS ENUM ('Tır', 'Kamyonet', 'Kamyon', 'Frigorifik_Tır', 'Tenteli_Tır', 'Tanker', 'Lowbed');

-- AlterTable
ALTER TABLE "TasiyiciProfil" ADD COLUMN     "arac_turu" "AracTuru" NOT NULL;
