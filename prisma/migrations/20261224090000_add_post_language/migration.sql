-- CreateEnum
CREATE TYPE "PostLanguage" AS ENUM ('EN', 'BN');

-- DropIndex
DROP INDEX "Post_slug_key";

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "language" "PostLanguage" NOT NULL DEFAULT 'EN';

-- CreateIndex
CREATE UNIQUE INDEX "Post_slug_language_key" ON "Post"("slug", "language");


-- Posts written before the language was stored: a Bengali title means a Bengali post.
UPDATE "Post" SET "language" = 'BN' WHERE "title" ~ U&'[\0980-\09FF]';
