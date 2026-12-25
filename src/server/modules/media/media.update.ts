import "server-only";
import type { UpdatedMediaDTO } from "@/lib/dto";
import { fileNameOf, parseKey, partsOf } from "@/lib/media/pathname";
import { ownsFile } from "@/lib/media/storage-config";
import type { UpdateMediaInput } from "@/lib/schemas/media";
import { writeAudit } from "@/server/core/audit";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { logger } from "@/server/core/logger";
import { here, openStorage } from "@/server/core/storage";
import { assertAdmin } from "@/server/modules/auth/auth.guard";
import { reserveAddress, updateReferences } from "./media.addresses";
import { driverOf, mediaSelect, toMediaDTO } from "./media.model";
import { requireStorage } from "./media.storage";
import { checkArrived, keepArrived } from "./media.upload";

// Changing a file: its details, its file name, or the file itself. A new name
// or file means a new address, which every post and project gets in the same
// transaction. The old address leads to the new one from then on.

const gone = () => AppError.notFound("That file no longer exists.");

const findTarget = (id: string) =>
  db.mediaAsset.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      fileName: true,
      alt: true,
      url: true,
      pathname: true,
      driver: true,
      environment: true,
      kind: true,
      visibility: true,
    },
  });
type Target = NonNullable<Awaited<ReturnType<typeof findTarget>>>;

type Columns = Partial<
  Parameters<typeof db.mediaAsset.update>[0]["data"] & { url: string }
>;

/** Saves the row and, when it got another address, everything that names the old one. */
async function saveChange(
  before: Target,
  { name, alt }: Pick<UpdateMediaInput, "name" | "alt">,
  actorId: string,
  moved?: {
    path: string;
    columns: Columns & { url: string };
    /** Set when another picture took its place. */
    size?: { width: number; height: number } | null;
    replaced: boolean;
  },
): Promise<UpdatedMediaDTO> {
  const row = await db.$transaction(async (tx) => {
    const updated = await tx.mediaAsset.update({
      // The key too: a change made meanwhile must not be overwritten.
      where: { id: before.id, pathname: before.pathname },
      data: { name, alt: alt ?? null, ...moved?.columns },
      select: mediaSelect,
    });
    if (moved) {
      if (moved.replaced)
        await tx.mediaAddress.updateMany({
          where: { mediaId: before.id },
          data: { replaced: true },
        });
      await tx.mediaAddress.update({
        where: { path: moved.path },
        data: { mediaId: before.id },
      });
      await updateReferences(tx, before.url, updated.url, moved.size);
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

/**
 * Puts another file in its place, wherever it is shown. It gets the next free
 * name: under the old one, browsers would show the old picture for a day.
 */
async function replace(
  before: Target,
  name: string,
  input: UpdateMediaInput & {
    replacement: NonNullable<UpdateMediaInput["replacement"]>;
  },
  actorId: string,
): Promise<UpdatedMediaDTO> {
  const { width, height, duration, fingerprint, ...sent } = input.replacement;
  const file = await checkArrived(sent);
  if (file.rule.kind !== before.kind || file.visibility !== before.visibility)
    throw AppError.badRequest(
      "Replace a file with one of the same kind, sent for the same visibility.",
    );
  const { folder } = partsOf(before.url);
  const saved = await keepArrived(
    { ...file, folder },
    name,
    ({ path }, columns) =>
      saveChange(before, input, actorId, {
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

export async function updateMedia(
  input: UpdateMediaInput,
): Promise<UpdatedMediaDTO> {
  const actor = await assertAdmin();
  const before = await findTarget(input.id);
  if (!before) throw gone();
  const current = partsOf(before.url).name;
  // One that wasn't touched stays, even if it is longer than a new one may be.
  const { fileName = current } = input;
  const name = [current, before.fileName].includes(fileName)
    ? current
    : (fileNameOf(fileName) ?? current);
  const { replacement } = input;
  if (replacement)
    return replace(before, name, { ...input, replacement }, actor.id);
  if (name !== current) return rename(before, name, input, actor.id);
  return saveChange(before, input, actor.id);
}
