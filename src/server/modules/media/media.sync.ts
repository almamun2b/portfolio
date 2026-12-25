import "server-only";
import { keyUnder } from "@/lib/media/pathname";
import {
  DRIVER_LABELS,
  MEDIA_DRIVERS,
  ownsFile,
  type MediaDriver,
} from "@/lib/media/storage-config";
import type { SyncMediaInput } from "@/lib/schemas/media";
import { writeAudit } from "@/server/core/audit";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { logger } from "@/server/core/logger";
import {
  here,
  openStorage,
  prefixOf,
  problemOf,
  type MediaStorage,
} from "@/server/core/storage";
import { assertAdmin } from "@/server/modules/auth/auth.guard";
import { copyFile, NameTakenError } from "./media.copy";
import { driverOf } from "./media.model";
import { outsideFolder, requireStorage, uploadDriver } from "./media.storage";

/** One call copies for about this long, so it ends before a host's time limit. */
const STEP_MS = 8_000;
const STEP_FILES = 20;

export interface SyncStep {
  /** Ids of the files that are in the chosen store and folder from now on. */
  moved: string[];
  /** Names of files that could not be copied. They still open from the old place. */
  failed: string[];
  /** Pass it to the next call; null when every file had its turn. */
  next: string | null;
}

interface Row {
  id: string;
  driver: string;
  pathname: string;
  environment: string | null;
}

async function pointTo(driver: MediaDriver, files: Row[], actorId: string) {
  if (!files.length) return;
  await db.$transaction(async (tx) => {
    for (const { id, driver: from, pathname } of files)
      // Nothing happens to a file that was deleted or moved meanwhile.
      await tx.mediaAsset.updateMany({
        where: { id, driver: from, pathname },
        data: { driver, pathname: keyUnder(prefixOf(driver), pathname) },
      });
    await writeAudit(
      {
        actorId,
        action: "media.sync",
        targetType: "media",
        metadata: { driver, files: files.length },
      },
      tx,
    );
  });
}

/**
 * A file that only changed folder inside its store leaves nothing behind. Its
 * row names the new place by now, so failing here costs no more than some space.
 */
async function removeOld(
  storage: MediaStorage,
  driver: MediaDriver,
  files: Row[],
) {
  for (const { pathname, environment } of files.filter(
    (file) => file.driver === driver,
  )) {
    // The live site may still open it from there.
    if (!ownsFile({ driver, environment }, here)) continue;
    try {
      await storage.remove(pathname);
    } catch (error) {
      logger.warn("media.sync_leftover", {
        key: pathname,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

/**
 * Brings files from the other stores to the one chosen in Settings, and files
 * that are in it already to this project's folder (MEDIA_PREFIX). A call does a
 * few; the browser calls again until `next` is null. A row names the new place
 * only once its file is there in full, so every file keeps opening throughout,
 * and stopping halfway does no harm. Nothing is deleted from another store.
 */
export async function syncMedia({
  mediaDriver,
  after,
}: SyncMediaInput): Promise<SyncStep> {
  const actor = await assertAdmin();
  if (mediaDriver !== (await uploadDriver()))
    throw AppError.conflict(
      `New files don't go to ${DRIVER_LABELS[mediaDriver]} any more. Reload the page and try again.`,
    );
  const target = await requireStorage(mediaDriver);
  const sources = MEDIA_DRIVERS.filter(
    (name) => name !== mediaDriver && !problemOf(name),
  );
  const files = await db.mediaAsset.findMany({
    where: {
      OR: [{ driver: { in: sources } }, outsideFolder(mediaDriver)],
      ...(after && { id: { gt: after } }),
    },
    select: {
      id: true,
      fileName: true,
      pathname: true,
      mimeType: true,
      size: true,
      driver: true,
      environment: true,
    },
    orderBy: { id: "asc" },
    take: STEP_FILES,
  });

  const started = Date.now();
  const moved: typeof files = [];
  const failed: string[] = [];
  let last: string | null = null;
  for (const file of files) {
    if (last && Date.now() - started > STEP_MS) break;
    try {
      await copyFile(
        await openStorage(driverOf(file.driver)),
        target,
        file,
        keyUnder(prefixOf(mediaDriver), file.pathname),
      );
      moved.push(file);
    } catch (error) {
      failed.push(
        error instanceof NameTakenError
          ? `${file.fileName} (${error.message})`
          : file.fileName,
      );
      logger.error("media.sync_failed", {
        key: file.pathname,
        to: mediaDriver,
        message: error instanceof Error ? error.message : String(error),
      });
    }
    last = file.id;
  }
  await pointTo(mediaDriver, moved, actor.id);
  await removeOld(target, mediaDriver, moved);
  const finished =
    files.length < STEP_FILES && last === (files.at(-1)?.id ?? null);
  return {
    moved: moved.map(({ id }) => id),
    failed,
    next: finished ? null : last,
  };
}
