import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/core/db";
import { logger } from "@/server/core/logger";
import { getClientIp, getUserAgent } from "@/server/core/request-context";

export interface AuditEvent {
  actorId?: string | null;
  /** `area.verb`, e.g. "user.create", "auth.signin.failed". */
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}

type AuditClient = Pick<typeof db, "auditLog">;

/**
 * Appends an audit row. Pass a transaction client to make the row part of the
 * same commit as the change it records: a failure is then thrown, because
 * Postgres has given the transaction up and would silently undo the change.
 * On its own (sign-in, sign-out) a failure is only logged, so a broken audit
 * table can't lock admins out.
 */
export async function writeAudit(
  event: AuditEvent,
  client?: AuditClient,
): Promise<void> {
  await writeAudits([event], client);
}

/** One row per event in a single insert, for changes to many records at once. */
export async function writeAudits(
  events: AuditEvent[],
  client?: AuditClient,
): Promise<void> {
  if (!events.length) return;
  try {
    const [ip, userAgent] = await Promise.all([getClientIp(), getUserAgent()]);
    await (client ?? db).auditLog.createMany({
      data: events.map((event) => ({
        actorId: event.actorId ?? null,
        action: event.action,
        targetType: event.targetType ?? null,
        targetId: event.targetId ?? null,
        ip,
        userAgent,
        metadata: (event.metadata ?? undefined) as
          Prisma.InputJsonValue | undefined,
      })),
    });
  } catch (error) {
    if (client) throw error;
    logger.error("audit.write_failed", error, { action: events[0]?.action });
  }
}
