import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { logger } from "@/server/core/logger";
import { hashPassword, verifyPassword } from "@/server/core/password";
import { consume, minutes } from "@/server/core/rate-limit";
import { assertAdmin, requireAdmin } from "@/server/modules/auth/auth.guard";
import { deleteMedia } from "@/server/modules/media/media.service";

/** Own password: needs the current one; other devices are signed out. */
export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
  currentSessionId: string,
): Promise<{ userId: string }> {
  const actor = await assertAdmin();
  const limit = await consume(`pwchange:${actor.id}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    throw AppError.rateLimited(
      `Too many attempts. Try again in about ${String(minutes(limit.retryAfterSec))} minutes.`,
    );
  }
  const row = await db.user.findUnique({
    where: { id: actor.id },
    select: { passwordHash: true },
  });
  const ok = row?.passwordHash
    ? await verifyPassword(row.passwordHash, currentPassword)
    : false;
  if (!ok) {
    await writeAudit({
      actorId: actor.id,
      action: "auth.password.change_failed",
      targetType: "user",
      targetId: actor.id,
    });
    throw AppError.validation("Your current password is incorrect.", {
      currentPassword: ["Your current password is incorrect."],
    });
  }
  const passwordHash = await hashPassword(newPassword);
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: actor.id },
      data: { passwordHash, passwordChangedAt: new Date() },
    });
    await tx.session.updateMany({
      where: {
        userId: actor.id,
        revokedAt: null,
        id: { not: currentSessionId },
      },
      data: { revokedAt: new Date() },
    });
    await writeAudit(
      {
        actorId: actor.id,
        action: "auth.password.change",
        targetType: "user",
        targetId: actor.id,
      },
      tx,
    );
  });
  return { userId: actor.id };
}

/** Address of your own private test picture, or null when you have none. */
export async function getPrivateImage(): Promise<string | null> {
  const admin = await requireAdmin();
  return getPrivateImageCached(admin.id);
}

async function getPrivateImageCached(userId: string): Promise<string | null> {
  "use cache";
  // MEDIA too: the file can be deleted from the media library.
  cacheTag(CACHE_TAGS.user(userId), CACHE_TAGS.MEDIA);
  cacheLife("admin");
  const row = await db.user.findUnique({
    where: { id: userId },
    select: { privateImage: { select: { url: true } } },
  });
  return row?.privateImage?.url ?? null;
}

/** Shows an uploaded private picture as your test image and deletes the one it replaces. */
export async function setPrivateImage(
  mediaId: string,
): Promise<{ userId: string }> {
  const actor = await assertAdmin();
  const image = await db.mediaAsset.findUnique({
    where: { id: mediaId },
    select: { kind: true, visibility: true, uploadedById: true },
  });
  if (
    image?.kind !== "IMAGE" ||
    image.visibility !== "PRIVATE" ||
    image.uploadedById !== actor.id
  )
    throw AppError.badRequest("Choose a private image that you uploaded.");
  const previousId = await db.$transaction(async (tx) => {
    const before = await tx.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { privateImageId: true },
    });
    await tx.user.update({
      where: { id: actor.id },
      data: { privateImageId: mediaId },
      select: { id: true },
    });
    await writeAudit(
      {
        actorId: actor.id,
        action: "user.private_image.change",
        targetType: "user",
        targetId: actor.id,
        metadata: { mediaId },
      },
      tx,
    );
    return before.privateImageId;
  });
  if (previousId && previousId !== mediaId) {
    try {
      await deleteMedia(previousId);
    } catch (error) {
      // The new picture is in place; the old one stays in the media library.
      logger.warn("account.old_private_image_kept", {
        mediaId: previousId,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { userId: actor.id };
}
