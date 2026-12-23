/**
 * Moves the media library from one kind of storage to another:
 *
 *   pnpm media:copy --from disk --to vercel-blob
 *
 * Each file is copied, and once all of it has arrived its row names the new
 * store. Addresses stay the same. The old copy is not deleted, and the script
 * can be run again. Both stores need their variables in .env (.env.example), and
 * so does the site that uses the database. Where NEW files go is chosen in
 * Settings > File storage, which also has a button that does the same as this
 * script; this one suits a big library and stores the site can't reach.
 */
import { parseArgs } from "node:util";
// First: loads .env before anything reads it.
import "../src/env-node";
import { keyUnder } from "../src/lib/media/pathname";
import {
  MEDIA_DRIVERS,
  type MediaDriver,
} from "../src/lib/media/storage-config";
import { db } from "../src/server/core/db";
import { openStorage, prefixOf } from "../src/server/core/storage";
import { copyFile } from "../src/server/modules/media/media.copy";

const { values } = parseArgs({
  options: { from: { type: "string" }, to: { type: "string" } },
});

function driverOf(option: "from" | "to"): MediaDriver {
  const driver = MEDIA_DRIVERS.find((name) => name === values[option]);
  if (driver) return driver;
  throw new Error(`--${option} must be one of ${MEDIA_DRIVERS.join(", ")}.`);
}

async function main() {
  const [fromName, toName] = [driverOf("from"), driverOf("to")];
  if (fromName === toName) throw new Error("--from and --to are the same.");
  const [from, to] = [await openStorage(fromName), await openStorage(toName)];
  const files = await db.mediaAsset.findMany({
    where: { driver: fromName },
    select: { id: true, pathname: true, mimeType: true, size: true },
    orderBy: { createdAt: "asc" },
  });
  const count = { copied: 0, present: 0, failed: 0 };
  for (const { id, pathname, mimeType, size } of files) {
    try {
      const toKey = keyUnder(prefixOf(toName), pathname);
      const file = { pathname, mimeType, size };
      const result = await copyFile(from, to, file, toKey);
      await db.mediaAsset.update({
        where: { id },
        data: { driver: toName, pathname: toKey },
        select: { id: true },
      });
      count[result] += 1;
      console.log(`${result.padEnd(7)} ${toKey}`);
    } catch (error) {
      count.failed += 1;
      console.error(
        `FAILED  ${pathname}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  console.log(
    `${String(files.length)} files in ${fromName}: ${String(count.copied)} copied, ${String(count.present)} already there, ${String(count.failed)} failed.`,
  );
  if (count.failed) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
