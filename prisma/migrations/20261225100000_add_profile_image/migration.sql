-- The private test picture goes; its file stays in the media library.

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_privateImageId_fkey";

-- DropIndex
DROP INDEX "User_privateImageId_key";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "privateImageId",
ADD COLUMN     "imageId" TEXT;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
