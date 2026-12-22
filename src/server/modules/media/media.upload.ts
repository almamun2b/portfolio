import "server-only";
import {
  generateClientTokenFromReadWriteToken,
  handleUpload,
  type HandleUploadBody,
} from "@vercel/blob/client";
import { env } from "@/env";
import type { MediaDTO } from "@/lib/dto";
import { ownPathnameRule } from "@/lib/media/pathname";
import type { MediaRule, MediaVisibility } from "@/lib/media/rules";
import { matchesSignature, SIGNATURE_BYTES } from "@/lib/media/signature";
import type { SaveUploadInput } from "@/lib/schemas/media";
import { writeAudit } from "@/server/core/audit";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import {
  getStorage,
  mediaEnvironment,
  storeToken,
} from "@/server/core/storage";
import { mediaFileUrl } from "@/server/core/storage/types";
import { assertAdmin } from "@/server/modules/auth/auth.guard";
import { isUniqueViolation } from "@/server/modules/users/users.model";
import { mediaSelect, toMediaDTO } from "./media.model";

// An upload takes three steps, because a Vercel function can't receive more
// than 4.5 MB: (1) prepareUpload says where the file may go, (2) the browser
// sends it straight to the store, (3) saveUpload checks what arrived and
// records it. Nothing the browser says about the file is trusted in step 3.

/** Long enough for 100 MB on a slow connection. */
const TOKEN_LIFETIME_MS = 60 * 60 * 1000;

export type UploadTarget = {
  pathname: string;
  mimeType: string;
} & (
  | { driver: "blob"; token: string; access: "public" | "private" }
  | { driver: "local"; url: string }
);

/** Where the browser may send one file of this type; null without storage. */
export async function uploadTarget(
  pathname: string,
  rule: MediaRule,
  visibility: MediaVisibility,
  uploaderId: string,
): Promise<UploadTarget | null> {
  const storage = getStorage(visibility);
  if (!storage) return null;
  const base = { pathname, mimeType: rule.mimeType };
  if (storage.driver === "local")
    return {
      ...base,
      driver: "local",
      url: mediaFileUrl(pathname),
    };
  return {
    ...base,
    driver: "blob",
    access: visibility === "PRIVATE" ? "private" : "public",
    // Good for this one name, type and size, and never for replacing a file.
    token: await generateClientTokenFromReadWriteToken({
      token: storeToken(visibility),
      pathname,
      allowedContentTypes: [rule.mimeType],
      maximumSizeInBytes: rule.maxSize,
      validUntil: Date.now() + TOKEN_LIFETIME_MS,
      addRandomSuffix: false,
      allowOverwrite: false,
      // Vercel can call back only on the live address: previews are protected.
      ...(env.VERCEL_ENV === "production"
        ? {
            onUploadCompleted: {
              callbackUrl: `${env.SITE_URL}/api/media/upload`,
              tokenPayload: uploaderId,
            },
          }
        : {}),
    }),
  };
}

/** Step 3, called by the browser once the store has the file. */
export async function saveUpload(input: SaveUploadInput): Promise<MediaDTO> {
  const actor = await assertAdmin();
  return registerUpload(input, actor.id);
}

/**
 * Step 3 again, called by Vercel Blob itself, so a file is not lost when the
 * tab is closed too early. The SDK checks the call's signature. Null when the
 * call was about something else.
 */
export async function completeUpload(
  body: HandleUploadBody,
  request: Request,
): Promise<MediaDTO | null> {
  let saved: MediaDTO | null = null;
  // The signature is made with the token of the store the file went to.
  const visibility =
    body.type === "blob.upload-completed"
      ? ownPathnameRule(body.payload.blob.pathname, mediaEnvironment)
          ?.visibility
      : undefined;
  await handleUpload({
    body,
    request,
    token: storeToken(visibility ?? "PUBLIC"),
    onBeforeGenerateToken: () =>
      Promise.reject(AppError.badRequest("Tokens are not given out here.")),
    onUploadCompleted: async ({ blob, tokenPayload }) => {
      if (!tokenPayload) return;
      const name = blob.pathname.split("/").at(-1) ?? blob.pathname;
      saved = await registerUpload(
        { pathname: blob.pathname, name },
        tokenPayload,
      );
    },
  });
  return saved;
}

type Details = Pick<SaveUploadInput, "name" | "width" | "height" | "duration">;

const find = (pathname: string) =>
  db.mediaAsset.findUnique({ where: { pathname }, select: mediaSelect });

/** The callback may have saved the file first, without what only the browser knows. */
async function complete(pathname: string, details: Details) {
  const row = await find(pathname);
  if (!row) return null;
  if (row.width || row.duration || !(details.width || details.duration))
    return toMediaDTO(row);
  const { name, width, height, duration } = details;
  return toMediaDTO(
    await db.mediaAsset.update({
      where: { pathname },
      data: {
        name,
        width: width ?? null,
        height: height ?? null,
        duration: duration ?? null,
      },
      select: mediaSelect,
    }),
  );
}

/** Checks a stored file and writes its row. Safe to call twice for one file. */
async function registerUpload(
  { pathname, ...details }: SaveUploadInput,
  uploaderId: string,
): Promise<MediaDTO> {
  const rule = ownPathnameRule(pathname, mediaEnvironment);
  const storage = rule && getStorage(rule.visibility);
  if (!rule || !storage)
    throw AppError.badRequest("That is not a file of this media library.");
  const known = await complete(pathname, details);
  if (known) return known;

  const file = await storage.stat(pathname);
  if (!file) throw AppError.badRequest("The file did not arrive. Try again.");
  const genuine =
    file.size <= rule.maxSize &&
    matchesSignature(
      await storage.readStart(pathname, SIGNATURE_BYTES),
      rule.extension,
    );
  if (!genuine) {
    await storage.remove(pathname);
    throw AppError.badRequest(
      `The file's content is not a real .${rule.extension} file.`,
    );
  }
  try {
    const row = await db.$transaction(async (tx) => {
      const created = await tx.mediaAsset.create({
        data: {
          kind: rule.kind,
          visibility: rule.visibility,
          name: details.name,
          url: file.url,
          pathname,
          mimeType: rule.mimeType,
          size: file.size,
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
    return toMediaDTO(row);
  } catch (error) {
    // The browser and the callback arrived together; the other one won.
    const other = isUniqueViolation(error)
      ? await complete(pathname, details)
      : null;
    if (other) return other;
    throw error;
  }
}
