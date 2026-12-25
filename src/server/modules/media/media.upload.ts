import "server-only";
import { after } from "next/server";
import { randomBytes } from "node:crypto";
import type { MediaDTO } from "@/lib/dto";
import { MEDIA_DRIVERS, type MediaDriver } from "@/lib/media/storage-config";
import {
  buildTempKey,
  fileNameOf,
  parseKey,
  partsOf,
} from "@/lib/media/pathname";
import {
  checkMediaFile,
  mediaRule,
  titleOf,
  type MediaRule,
  type MediaVisibility,
} from "@/lib/media/rules";
import { matchesSignature, SIGNATURE_BYTES } from "@/lib/media/signature";
import type { PrepareUploadInput, SaveUploadInput } from "@/lib/schemas/media";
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
  type UploadRequest,
} from "@/server/core/storage";
import { assertAdmin } from "@/server/modules/auth/auth.guard";
import { reserveAddress, type Address } from "./media.addresses";
import { firstBytes } from "./media.bytes";
import { driverOf, mediaSelect, toMediaDTO } from "./media.model";
import { requireStorage, uploadDriver } from "./media.storage";

// An upload takes three steps, because a Vercel function can't receive more
// than 4.5 MB: (1) prepareUpload says where the file may go, (2) the browser
// sends it straight to the store's tmp/ folder, (3) saveUpload checks what
// arrived, moves it to an address of its own and records it. Nothing the
// browser says about the file is trusted in step 3, and nothing in tmp/ can be
// opened.

const HOUR_MS = 60 * 60 * 1000;
let lastSweep = 0;

/** Clears out uploads nobody finished, at most once an hour and after the answer is sent. */
function sweepLater() {
  if (Date.now() - lastSweep < HOUR_MS) return;
  lastSweep = Date.now();
  after(async () => {
    // Every store that is set up: the choice may have changed since.
    for (const driver of MEDIA_DRIVERS.filter((name) => !problemOf(name))) {
      try {
        const storage = await openStorage(driver);
        await storage.sweepTemporary?.(
          prefixOf(driver),
          new Date(Date.now() - 24 * HOUR_MS),
        );
      } catch (error) {
        logger.warn("media.sweep_failed", {
          driver,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
  });
}

export type UploadTarget = UploadRequest & {
  pathname: string;
  /** Sent back in step 3: the choice in Settings may change in between. */
  driver: MediaDriver;
};

/** The oldest public file made from the same original, if it can still be opened. */
async function findCopy(fingerprint: string): Promise<MediaDTO | null> {
  const rows = await db.mediaAsset.findMany({
    where: { fingerprint, visibility: "PUBLIC" },
    select: { ...mediaSelect, pathname: true },
    orderBy: { createdAt: "asc" },
    take: 5,
  });
  for (const row of rows) {
    const driver = driverOf(row.driver);
    if (problemOf(driver)) continue;
    const storage = await openStorage(driver);
    if ((await storage.stat(row.pathname)) !== null) return toMediaDTO(row);
  }
  return null;
}

/**
 * Step 1: checks the file's name and size, and says where to send it. With
 * `reuse` (what is pasted into the editor) a file the library has already is
 * the answer instead, and nothing is sent.
 */
export async function prepareUpload(
  input: PrepareUploadInput,
): Promise<{ target: UploadTarget } | { existing: MediaDTO }> {
  await assertAdmin();
  const existing =
    input.reuse && input.visibility === "PUBLIC"
      ? await findCopy(input.reuse)
      : null;
  if (existing) return { existing };
  const rule = mediaRule(input.name);
  const problem = checkMediaFile({ ...input, type: rule?.mimeType ?? "" });
  if (!rule || problem)
    throw AppError.badRequest(problem ?? "This file type isn't allowed.");
  const driver = await uploadDriver();
  const storage = await requireStorage(driver);
  sweepLater();
  const pathname = buildTempKey({
    prefix: prefixOf(driver),
    visibility: input.visibility,
    name: input.name,
    extension: rule.extension,
    random: randomBytes(6).toString("hex"),
    now: new Date(),
  });
  const request = await storage.uploadRequest(pathname, {
    mimeType: rule.mimeType,
    size: input.size,
  });
  return { target: { ...request, pathname, driver } };
}

/** A file that arrived in tmp/ and is what it says it is. */
export interface ArrivedFile {
  sent: string;
  prefix: string;
  /** `<public|private>/<year>/<month>` */
  folder: string;
  visibility: MediaVisibility;
  rule: MediaRule;
  driver: MediaDriver;
  storage: MediaStorage;
  size: number;
}

/** Checks a file the browser says it sent. Removes one that is not genuine. */
export async function checkArrived({
  pathname: sent,
  driver,
}: Pick<SaveUploadInput, "pathname" | "driver">): Promise<ArrivedFile> {
  const key = parseKey(sent);
  if (!key?.temporary || key.prefix !== prefixOf(driver))
    throw AppError.badRequest("That is not an upload of this media library.");
  const storage = await requireStorage(driver);
  const { visibility, rule, prefix, path } = key;
  const size = await storage.stat(sent);
  if (size === null)
    throw AppError.badRequest("The file did not arrive. Try again.");
  const genuine =
    size <= rule.maxSize &&
    matchesSignature(
      await firstBytes(
        (await storage.read(sent)) ?? new Blob().stream(),
        SIGNATURE_BYTES,
      ),
      rule.extension,
    );
  if (!genuine) {
    await storage.remove(sent);
    throw AppError.badRequest(
      `The file's content is not a real .${rule.extension} file.`,
    );
  }
  const { folder } = partsOf(path);
  return { sent, prefix, folder, visibility, rule, driver, storage, size };
}

/**
 * Moves a checked file from tmp/ to an address of its own, and has `save` write
 * it down. If that fails the file goes again: one without a row could never be
 * found.
 */
export async function keepArrived<T>(
  { sent, storage, folder, prefix, rule, driver, size }: ArrivedFile,
  /** The name it should get, if it is free. */
  name: string,
  save: (
    address: Address,
    columns: ReturnType<typeof fileColumns>,
  ) => Promise<T>,
): Promise<T> {
  const { extension } = rule;
  const address = await reserveAddress({
    folder,
    name,
    extension,
    prefix,
    storage,
  });
  if (!address) throw new Error("unreachable: a new file has no name yet");
  try {
    await storage.move(sent, address.pathname);
    try {
      return await save(address, fileColumns(address, rule, driver, size));
    } catch (error) {
      await storage.remove(address.pathname);
      throw error;
    }
  } catch (error) {
    await address.release();
    throw error;
  }
}

/** What the row says about where the file is and what it is. */
const fileColumns = (
  { url, pathname, fileName }: Address,
  { kind, mimeType }: MediaRule,
  driver: MediaDriver,
  size: number,
) => ({
  url,
  pathname,
  fileName,
  driver,
  environment: driver === "disk" ? null : here,
  kind,
  mimeType,
  size,
});

/** Step 3, called by the browser once the store has the file. */
export async function saveUpload({
  pathname,
  driver,
  ...details
}: SaveUploadInput): Promise<MediaDTO> {
  const actor = await assertAdmin();
  const file = await checkArrived({ pathname, driver });
  const created = await keepArrived(
    file,
    fileNameOf(details.name) ?? "file",
    (address, columns) =>
      db.$transaction(async (tx) => {
        const row = await tx.mediaAsset.create({
          data: {
            ...columns,
            visibility: file.visibility,
            name: titleOf(details.name),
            width: details.width ?? null,
            height: details.height ?? null,
            duration: details.duration ?? null,
            fingerprint: details.fingerprint ?? null,
            uploadedById: actor.id,
          },
          select: mediaSelect,
        });
        await tx.mediaAddress.update({
          where: { path: address.path },
          data: { mediaId: row.id },
        });
        await writeAudit(
          {
            actorId: actor.id,
            action: "media.create",
            targetType: "media",
            targetId: row.id,
            metadata: { name: row.name, file: row.fileName, size: row.size },
          },
          tx,
        );
        return row;
      }),
  );
  return toMediaDTO(created);
}
