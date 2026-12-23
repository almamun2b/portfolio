-- CreateEnum
CREATE TYPE "MediaVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- AlterTable
ALTER TABLE "MediaAsset" ADD COLUMN "visibility" "MediaVisibility" NOT NULL DEFAULT 'PUBLIC';
