import "server-only";
import { after } from "next/server";
import { randomBytes } from "node:crypto";
import type { MediaDTO } from "@/lib/dto";
import { MEDIA_DRIVERS, type MediaDriver } from "@/lib/media/storage-config";
import { buildTempKey, mediaUrl, parseKey } from "@/lib/media/pathname";
import {
  checkMediaFile,
  mediaRule,
  type MediaVisibility,
} from "@/lib/media/rules";
import { matchesSignature, SIGNATURE_BYTES } from "@/lib/media/signature";
import type { PrepareUploadInput, SaveUploadInput } from "@/lib/schemas/media";
import { writeAudit } from "@/server/core/audit";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { logger } from "@/server/core/logger";
import {
  openStorage,
  prefixOf,
  problemOf,
  type MediaStorage,
  type UploadRequest,
} from "@/server/core/storage";
import { assertAdmin } from "@/server/modules/auth/auth.guard";
import { mediaSelect, toMediaDTO } from "./media.model";
import { requireStorage, uploadDriver } from "./media.storage";

// An upload takes three steps, because a Vercel function can't receive more
// than 4.5 MB: (1) prepareUpload says where the file may go, (2) the browser
// sends it straight to the store's tmp/ folder, (3) saveUpload checks what
// arrived, moves it to its own place and records it. Nothing the browser says
// about the file is trusted in step 3, and nothing in tmp/ can be opened.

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

/** Step 1: checks the file's name and size, and says where to send it. */
export async function prepareUpload(
  input: PrepareUploadInput,
): Promise<UploadTarget> {
  await assertAdmin();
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
  return { ...request, pathname, driver };
}

/** Reads no more than it must: the rest of the file is never downloaded. */
async function firstBytes(
  storage: MediaStorage,
  key: string,
  length: number,
): Promise<Uint8Array> {
  const body = await storage.read(key);
  if (!body) return new Uint8Array();
  const reader = body.getReader();
  const start = new Uint8Array(length);
  let filled = 0;
  while (filled < length) {
    const { done, value } = await reader.read();
    if (done) break;
    const part = value.subarray(0, length - filled);
    start.set(part, filled);
    filled += part.length;
  }
  await reader.cancel();
  return start.subarray(0, filled);
}

type Details = Omit<SaveUploadInput, "pathname" | "driver">;

interface NewFile {
  pathname: string;
  driver: MediaDriver;
  visibility: MediaVisibility;
  kind: MediaDTO["kind"];
  mimeType: string;
  size: number;
}

/** The row for a stored file, with its audit entry. */
function record(file: NewFile, details: Details, uploaderId: string) {
  return db.$transaction(async (tx) => {
    const created = await tx.mediaAsset.create({
      data: {
        ...file,
        url: mediaUrl(file.pathname),
        name: details.name,
        width: details.width ?? null,
        height: details.height ?? null,
        duration: details.duration ?? null,
        uploadedById: uploaderId,
      },
      select: mediaSelect,
    });
    await writeAudit(
      {
        actorId: uploaderId,
        action: "media.create",
        targetType: "media",
        targetId: created.id,
        metadata: { name: created.name, size: created.size },
      },
      tx,
    );
    return created;
  });
}

/** Step 3, called by the browser once the store has the file. Asking twice gives the same file. */
export async function saveUpload({
  pathname: sent,
  driver,
  ...details
}: SaveUploadInput): Promise<MediaDTO> {
  const actor = await assertAdmin();
  const key = parseKey(sent);
  if (!key?.temporary || key.prefix !== prefixOf(driver))
    throw AppError.badRequest("That is not an upload of this media library.");
  const storage = await requireStorage(driver);
  const { finalKey: pathname, visibility, rule } = key;
  const known = await db.mediaAsset.findUnique({
    where: { pathname },
    select: mediaSelect,
  });
  if (known) return toMediaDTO(known);

  const size = await storage.stat(sent);
  if (size === null)
    throw AppError.badRequest("The file did not arrive. Try again.");
  const genuine =
    size <= rule.maxSize &&
    matchesSignature(
      await firstBytes(storage, sent, SIGNATURE_BYTES),
      rule.extension,
    );
  if (!genuine) {
    await storage.remove(sent);
    throw AppError.badRequest(
      `The file's content is not a real .${rule.extension} file.`,
    );
  }
  await storage.move(sent, pathname);
  try {
    const { kind, mimeType } = rule;
    const file = { pathname, driver, visibility, kind, mimeType, size };
    return toMediaDTO(await record(file, details, actor.id));
  } catch (error) {
    // A file without a row could never be found again.
    await storage.remove(pathname);
    throw error;
  }
}
