/*
  Warnings:

  - The `os` column on the `devices_info` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "MobileOS" AS ENUM ('android', 'ios');

-- AlterTable
ALTER TABLE "devices_info" DROP COLUMN "os",
ADD COLUMN     "os" "MobileOS";
