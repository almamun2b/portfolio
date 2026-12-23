-- Which store each file is in, so that choosing another one in Settings only
-- affects new uploads. Until now a key without a prefix was on disk.
ALTER TABLE "MediaAsset" ADD COLUMN "driver" TEXT;

UPDATE "MediaAsset"
SET "driver" = CASE WHEN "pathname" ~ '^(public|private)/' THEN 'disk' ELSE 'vercel-blob' END;

ALTER TABLE "MediaAsset" ALTER COLUMN "driver" SET NOT NULL;
