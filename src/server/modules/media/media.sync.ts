import "server-only";
import {
  DRIVER_LABELS,
  MEDIA_DRIVERS,
  type MediaDriver,
} from "@/lib/media/storage-config";
import type { SyncMediaInput } from "@/lib/schemas/media";
import { writeAudit } from "@/server/core/audit";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { logger } from "@/server/core/logger";
import { openStorage, problemOf } from "@/server/core/storage";
import { assertAdmin } from "@/server/modules/auth/auth.guard";
import { copyFile } from "./media.copy";
import { driverOf } from "./media.model";
import { requireStorage, uploadDriver } from "./media.storage";

/** One call copies for about this long, so it ends before a host's time limit. */
const STEP_MS = 8_000;
const STEP_FILES = 20;

export interface SyncStep {
  /** Ids of the files that are in the chosen store from now on. */
  moved: string[];
  /** Names of files that could not be copied. They still open from the old store. */
  failed: string[];
  /** Pass it to the next call; null when every file had its turn. */
  next: string | null;
}

async function pointTo(
  driver: MediaDriver,
  files: { id: string; driver: string }[],
  actorId: string,
) {
  if (!files.length) return;
  await db.$transaction(async (tx) => {
    for (const file of files)
      // Nothing happens to a file that was deleted meanwhile.
      await tx.mediaAsset.updateMany({
        where: { id: file.id, driver: file.driver },
        data: { driver },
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
 * Brings files from the other stores to the one chosen in Settings, a few per
 * call; the browser calls again until `next` is null. A row names the new store
 * only once its file is there in full, so every file keeps opening throughout,
 * and stopping halfway does no harm. Nothing is deleted from the old store.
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
    where: { driver: { in: sources }, ...(after && { id: { gt: after } }) },
    select: {
      id: true,
      name: true,
      pathname: true,
      mimeType: true,
      size: true,
      driver: true,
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
      await copyFile(await openStorage(driverOf(file.driver)), target, file);
      moved.push(file);
    } catch (error) {
      failed.push(file.name);
      logger.error("media.sync_failed", {
        key: file.pathname,
        to: mediaDriver,
        message: error instanceof Error ? error.message : String(error),
      });
    }
    last = file.id;
  }
  await pointTo(mediaDriver, moved, actor.id);
  const finished =
    files.length < STEP_FILES && last === (files.at(-1)?.id ?? null);
  return {
    moved: moved.map(({ id }) => id),
    failed,
    next: finished ? null : last,
  };
}
