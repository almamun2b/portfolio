-- Which site a file in a shared store belongs to. Until now that was the first
-- folder of its key (production/…, preview/…), which new keys don't have.
ALTER TABLE "MediaAsset" ADD COLUMN "environment" TEXT;

UPDATE "MediaAsset"
SET "environment" = substring("pathname" from '^([a-z][a-z0-9-]*)/(?:public|private)/');
