-- Files are no longer compared with the ones the library has: each upload is a
-- new file, so nothing reads this any more.
-- DropIndex
DROP INDEX "MediaAsset_fingerprint_idx";

-- AlterTable
ALTER TABLE "MediaAsset" DROP COLUMN "fingerprint";
