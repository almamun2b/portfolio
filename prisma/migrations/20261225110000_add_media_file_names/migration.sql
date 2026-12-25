-- AlterTable
ALTER TABLE "MediaAsset" ADD COLUMN     "fileName" TEXT,
ADD COLUMN     "fingerprint" TEXT;

-- The file name is the last part of the address, which stays as it is.
UPDATE "MediaAsset" SET "fileName" = regexp_replace("url", '^.*/', '');

ALTER TABLE "MediaAsset" ALTER COLUMN "fileName" SET NOT NULL;

-- The name is a title now, so it loses its extension: "Designer.png" -> "Designer".
UPDATE "MediaAsset"
SET "name" = regexp_replace("name", '\.(jpe?g|png|webp|avif|gif|mp4|webm|mp3|m4a|wav|ogg|pdf|docx?|xlsx?|pptx?|txt|csv)$', '', 'i')
WHERE "name" ~* '[^[:space:]].*\.(jpe?g|png|webp|avif|gif|mp4|webm|mp3|m4a|wav|ogg|pdf|docx?|xlsx?|pptx?|txt|csv)$';

-- CreateTable
CREATE TABLE "MediaAddress" (
    "path" TEXT NOT NULL,
    "mediaId" TEXT,
    "replaced" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaAddress_pkey" PRIMARY KEY ("path")
);

-- Every file there is keeps its address: /media/<path>.<extension>
INSERT INTO "MediaAddress" ("path", "mediaId", "updatedAt")
SELECT regexp_replace(regexp_replace("url", '^/media/', ''), '\.[^./]+$', ''), "id", CURRENT_TIMESTAMP
FROM "MediaAsset"
ON CONFLICT ("path") DO NOTHING;

-- CreateIndex
CREATE INDEX "MediaAddress_mediaId_idx" ON "MediaAddress"("mediaId");

-- CreateIndex
CREATE INDEX "MediaAsset_fingerprint_idx" ON "MediaAsset"("fingerprint");

-- AddForeignKey
ALTER TABLE "MediaAddress" ADD CONSTRAINT "MediaAddress_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
