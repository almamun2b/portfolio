import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { SessionDTO } from "@/lib/dto";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import {
  assertAdmin,
  getSession,
  requireAdmin,
} from "@/server/modules/auth/auth.guard";
import { toSessionDTO } from "./sessions.model";
import * as repo from "./sessions.repository";

async function listActiveSessionsCached(userId: string) {
  "use cache";
  cacheTag(CACHE_TAGS.sessions(userId));
  cacheLife("admin");
  const rows = await repo.findActive(userId);
  return rows.map(toSessionDTO);
}

/** Active (not revoked, not expired) sessions of one user. */
export async function listUserSessions(userId: string): Promise<SessionDTO[]> {
  await requireAdmin();
  const currentId = (await getSession())?.sessionId;
  const rows = await listActiveSessionsCached(userId);
  return rows.map((r) => ({ ...r, current: r.id === currentId }));
}

export async function revokeSession(
  sessionId: string,
): Promise<{ userId: string }> {
  const actor = await assertAdmin();
  const row = await repo.findById(sessionId);
  if (!row) throw AppError.notFound("That session no longer exists.");
  if ((await getSession())?.sessionId === sessionId) {
    throw AppError.conflict("That's this device. Use Sign out instead.");
  }
  // Ended already is what was asked for, and nothing to put on record.
  if (row.revokedAt) return { userId: row.userId };
  await transaction(async (tx) => {
    await repo.revoke(row.id, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "session.revoke",
        targetType: "user",
        targetId: row.userId,
        metadata: { sessionId },
      },
      tx,
    );
  });
  return { userId: row.userId };
}

/** Signs a user out on every device. For your own account the current device stays. */
export async function revokeAllSessions(
  userId: string,
): Promise<{ count: number }> {
  const actor = await assertAdmin();
  const keep =
    userId === actor.id ? (await getSession())?.sessionId : undefined;
  return transaction(async (tx) => {
    const { count } = await repo.revokeAll(userId, keep, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "session.revoke_all",
        targetType: "user",
        targetId: userId,
        metadata: { count },
      },
      tx,
    );
    return { count };
  });
}
