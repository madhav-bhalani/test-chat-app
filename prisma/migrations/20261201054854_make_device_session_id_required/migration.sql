/*
  Warnings:

  - Made the column `sessionId` on table `devices_info` required. This step will fail if there are existing NULL values in that column.

*/
-- DropIndex
DROP INDEX "devices_info_sessionId_idx";

-- AlterTable
ALTER TABLE "devices_info" ALTER COLUMN "sessionId" SET NOT NULL;
