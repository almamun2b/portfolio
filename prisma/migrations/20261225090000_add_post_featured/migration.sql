-- The post in the large card at the top of /blog. Both copies of a post carry it.
ALTER TABLE "Post" ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false;
