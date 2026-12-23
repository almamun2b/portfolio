-- A private test picture on the account page.

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "privateImageId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_privateImageId_key" ON "User"("privateImageId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_privateImageId_fkey" FOREIGN KEY ("privateImageId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Files are now kept as public/… or private/…, and every address is this
-- site's own /media/<key>, whichever store holds the file. Move the files that
-- were saved on disk from .media/local/ to media/public/ and media/private/.
UPDATE "MediaAsset"
SET
  "pathname" = regexp_replace(regexp_replace("pathname", '^local/private/', 'private/'), '^local/', 'public/'),
  "url" = replace(replace("url", '/api/media/files/local/private/', '/media/private/'), '/api/media/files/local/', '/media/public/')
WHERE "pathname" LIKE 'local/%';

UPDATE "Post"
SET
  "coverUrl" = replace("coverUrl", '/api/media/files/local/', '/media/public/'),
  "body" = replace("body", '/api/media/files/local/', '/media/public/')
WHERE "coverUrl" LIKE '%/api/media/files/local/%' OR "body" LIKE '%/api/media/files/local/%';

UPDATE "Project"
SET "media" = replace("media"::text, '/api/media/files/local/', '/media/public/')::jsonb
WHERE "media"::text LIKE '%/api/media/files/local/%';
