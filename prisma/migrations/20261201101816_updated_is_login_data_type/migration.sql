/*
  Warnings:

  - The `isLogin` column on the `devices_info` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "devices_info" DROP COLUMN "isLogin",
ADD COLUMN     "isLogin" BOOLEAN NOT NULL DEFAULT false;
