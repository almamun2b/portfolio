import "server-only";
import { writeAudit } from "@/server/core/audit";
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { hashPassword, verifyPassword } from "@/server/core/password";
import { consume, minutes } from "@/server/core/rate-limit";
import { assertAccess } from "@/server/modules/auth/auth.guard";
import * as media from "../media/media.repository";
import * as sessions from "../sessions/sessions.repository";
import * as users from "../users/users.repository";

/** Own password: needs the current one; other devices are signed out. */
export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
  currentSessionId: string,
): Promise<{ userId: string }> {
  const actor = await assertAccess("account");
  const limit = await consume(`pwchange:${actor.id}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    throw AppError.rateLimited(
      `Too many attempts. Try again in about ${String(minutes(limit.retryAfterSec))} minutes.`,
    );
  }
  const row = await users.findCredentials({ id: actor.id });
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
  await transaction(async (tx) => {
    await users.update(
      actor.id,
      { passwordHash, passwordChangedAt: new Date() },
      tx,
    );
    await sessions.revokeAll(actor.id, currentSessionId, tx);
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

/** Your profile picture, or none. Any public picture of the library will do. */
export async function setProfileImage(
  mediaId: string | null,
): Promise<{ userId: string }> {
  const actor = await assertAccess("account");
  if (mediaId) {
    const image = await media.findById(mediaId);
    if (image?.kind !== "IMAGE" || image.visibility !== "PUBLIC")
      throw AppError.badRequest("Choose a public image from the library.");
  }
  await transaction(async (tx) => {
    await users.update(actor.id, { imageId: mediaId }, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "user.image.change",
        targetType: "user",
        targetId: actor.id,
        metadata: { mediaId },
      },
      tx,
    );
  });
  return { userId: actor.id };
}
