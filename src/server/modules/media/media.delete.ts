import "server-only";
import type { DeletedMediaDTO } from "@/lib/dto";
import { ownsFile } from "@/lib/media/storage-config";
import { writeAudit } from "@/server/core/audit";
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { logger } from "@/server/core/logger";
import { here } from "@/server/core/storage";
import { assertAccess } from "@/server/modules/auth/auth.guard";
import * as addresses from "./media-address.repository";
import { driverOf } from "./media.model";
import * as repo from "./media.repository";
import { findUsage } from "./media.service";
import { requireStorage } from "./media.storage";

/** Refuses while anything still shows the file, drafts included. */
async function remove(
  target: repo.MediaTarget,
  actorId: string,
): Promise<void> {
  const { id, name, url, pathname, environment } = target;
  const usage = await findUsage(url);
  if (usage.length)
    throw AppError.conflict(
      `Still used in ${usage.map((item) => `“${item.title}”`).join(", ")}. Remove it there first.`,
    );
  // A preview deployment that shares the store must not delete live files.
  const driver = driverOf(target.driver);
  if (!ownsFile({ driver, environment }, here))
    throw AppError.conflict(
      "This file belongs to another site or environment and can't be deleted from here.",
    );
  const storage = await requireStorage(driver);
  // The file goes first: if the row then fails to go, deleting again works,
  // while a file without a row could never be found.
  await storage.remove(pathname);
  await transaction(async (tx) => {
    await writeAudit(
      {
        actorId,
        action: "media.delete",
        targetType: "media",
        targetId: id,
        metadata: { name, pathname },
      },
      tx,
    );
    await addresses.orphan(id, tx);
    await repo.remove(id, tx);
  });
}

export async function deleteMedia(id: string): Promise<void> {
  const actor = await assertAccess("media");
  const target = await repo.findTarget(id);
  if (!target) throw AppError.notFound("That file no longer exists.");
  await remove(target, actor.id);
}

/** Deletes what it can, and says which files stayed and why. */
export async function deleteMediaFiles(
  ids: string[],
): Promise<DeletedMediaDTO> {
  const actor = await assertAccess("media");
  // One that is gone already is what was asked for.
  const targets = await repo.findTargets(ids);
  const result: DeletedMediaDTO = { deleted: 0, kept: [] };
  for (const target of targets) {
    try {
      await remove(target, actor.id);
      result.deleted += 1;
    } catch (error) {
      const expected = error instanceof AppError;
      if (!expected)
        logger.error("media.delete_failed", error, { id: target.id });
      result.kept.push({
        id: target.id,
        name: target.name,
        reason: expected ? error.message : "It could not be deleted.",
      });
    }
  }
  return result;
}
