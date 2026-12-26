import "server-only";
import type { UpdatedMediaDTO } from "@/lib/dto";
import { fileNameOf, parseKey, partsOf } from "@/lib/media/pathname";
import { ownsFile } from "@/lib/media/storage-config";
import type { ReplaceMediaInput, UpdateMediaInput } from "@/lib/schemas/media";
import { writeAudit } from "@/server/core/audit";
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { logger } from "@/server/core/logger";
import { here, openStorage } from "@/server/core/storage";
import { assertAccess } from "@/server/modules/auth/auth.guard";
import * as addresses from "./media-address.repository";
import { reserveAddress } from "./media.addresses";
import { driverOf, toMediaDTO } from "./media.model";
import * as repo from "./media.repository";
import { requireStorage } from "./media.storage";
import { checkArrived, keepArrived } from "./media.upload";

// Changing a file: its details, its file name, or the file itself. A new name
// or file means a new address, which every post and project gets in the same
// transaction. The old address leads to the new one from then on.

const gone = () => AppError.notFound("That file no longer exists.");

type Target = repo.MediaTarget;
type Columns = Parameters<typeof repo.update>[1];

/** Saves the row and, when it got another address, everything that names the old one. */
async function saveChange(
  before: Target,
  { name, alt }: { name: string; alt?: string | null | undefined },
  actorId: string,
  moved?: {
    path: string;
    columns: Columns & { url: string };
    /** Set when another picture took its place. */
    size?: { width: number; height: number } | null;
    replaced: boolean;
  },
): Promise<UpdatedMediaDTO> {
  const row = await transaction(async (tx) => {
    const updated = await repo.update(
      before,
      { name, alt: alt ?? null, ...moved?.columns },
      tx,
    );
    if (moved) {
      if (moved.replaced) await addresses.markReplaced(before.id, tx);
      await addresses.assign(moved.path, before.id, tx);
      await addresses.updateReferences(before.url, updated.url, moved.size, tx);
    }
    await writeAudit(
      {
        actorId,
        action: moved?.replaced ? "media.replace" : "media.update",
        targetType: "media",
        targetId: before.id,
        metadata: {
          from: { name: before.name, file: before.fileName, alt: before.alt },
          to: {
            name: updated.name,
            file: updated.fileName,
            alt: updated.alt,
          },
        },
      },
      tx,
    );
    return updated;
  });
  return { ...toMediaDTO(row), moved: moved !== undefined };
}

/** Gives the file another name, in the store as well. */
async function rename(
  before: Target,
  name: string,
  input: UpdateMediaInput,
  actorId: string,
): Promise<UpdatedMediaDTO> {
  const key = parseKey(before.pathname);
  if (!key) throw new Error(`Not a media key: ${before.pathname}`);
  const driver = driverOf(before.driver);
  // A preview deployment that shares the store must not rename live files.
  if (!ownsFile({ driver, environment: before.environment }, here))
    throw AppError.conflict(
      "This file belongs to another site or environment and can't be renamed from here.",
    );
  const storage = await requireStorage(driver);
  const { folder, name: current } = partsOf(before.url);
  const address = await reserveAddress({
    folder,
    name,
    extension: key.rule.extension,
    prefix: key.prefix,
    storage,
    ownerId: before.id,
    current,
  });
  // "designer" is taken, and "designer-1" is what it has already.
  if (!address) return saveChange(before, input, actorId);
  const { pathname, path, url, fileName } = address;
  try {
    await storage.move(before.pathname, pathname);
    try {
      return await saveChange(before, input, actorId, {
        path,
        columns: { pathname, url, fileName },
        replaced: false,
      });
    } catch (error) {
      await storage.move(pathname, before.pathname);
      throw error;
    }
  } catch (error) {
    await address.release();
    throw error;
  }
}

/** The new file is safe by now, so failing here costs no more than some space. */
async function removeReplaced({ pathname, driver, environment }: Target) {
  try {
    const store = driverOf(driver);
    if (!ownsFile({ driver: store, environment }, here)) return;
    await (await openStorage(store)).remove(pathname);
  } catch (error) {
    logger.warn("media.replace_leftover", {
      key: pathname,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function updateMedia(
  input: UpdateMediaInput,
): Promise<UpdatedMediaDTO> {
  const actor = await assertAccess("media");
  const before = await repo.findTarget(input.id);
  if (!before) throw gone();
  const current = partsOf(before.url).name;
  // One that wasn't touched stays, even if it is longer than a new one may be.
  const { fileName = current } = input;
  const name = [current, before.fileName].includes(fileName)
    ? current
    : (fileNameOf(fileName) ?? current);
  if (name !== current) return rename(before, name, input, actor.id);
  return saveChange(before, input, actor.id);
}

/**
 * Puts another file in its place, wherever it is shown; its name and
 * description stay. It gets the next free file name: under the old one,
 * browsers would show the old picture for a day.
 */
export async function replaceMedia({
  id,
  upload,
}: ReplaceMediaInput): Promise<UpdatedMediaDTO> {
  const actor = await assertAccess("media");
  const before = await repo.findTarget(id);
  if (!before) throw gone();
  const { width, height, duration, fingerprint, ...sent } = upload;
  const file = await checkArrived(sent);
  if (file.rule.kind !== before.kind || file.visibility !== before.visibility)
    throw AppError.badRequest(
      "Replace a file with one of the same kind, sent for the same visibility.",
    );
  const { folder, name } = partsOf(before.url);
  const saved = await keepArrived(
    { ...file, folder },
    name,
    ({ path }, columns) =>
      saveChange(before, before, actor.id, {
        path,
        columns: {
          ...columns,
          width: width ?? null,
          height: height ?? null,
          duration: duration ?? null,
          fingerprint: fingerprint ?? null,
        },
        size: width && height ? { width, height } : null,
        replaced: true,
      }),
  );
  await removeReplaced(before);
  return saved;
}
