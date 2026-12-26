import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { SESSION_IDLE_MS } from "@/lib/auth/session-policy";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import { sessionSelect } from "./sessions.model";

/** Not revoked, not expired, and used not long ago. */
const active = () => {
  const now = Date.now();
  return {
    revokedAt: null,
    expiresAt: { gt: new Date(now) },
    lastSeenAt: { gt: new Date(now - SESSION_IDLE_MS) },
  } satisfies Prisma.SessionWhereInput;
};

export const findActive = (userId: string) =>
  db.session.findMany({
    where: { userId, ...active() },
    select: sessionSelect,
    orderBy: { lastSeenAt: "desc" },
    take: 50,
  });

export const countActive = () => db.session.count({ where: active() });

export const findById = (id: string) =>
  db.session.findUnique({
    where: { id },
    select: { id: true, userId: true, revokedAt: true },
  });

/** With the owner's status and role, to decide whether it still counts. */
export const findByTokenHash = (tokenHash: string) =>
  db.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      lastSeenAt: true,
      revokedAt: true,
      user: { select: { status: true, role: true } },
    },
  });

export const create = (data: Prisma.SessionUncheckedCreateInput) =>
  db.session.create({ data, select: { id: true } });

export const touch = (id: string) =>
  db.session.update({
    where: { id },
    data: { lastSeenAt: new Date() },
    select: { id: true },
  });

export const revoke = (id: string, client: Tx = db) =>
  client.session.update({
    where: { id },
    data: { revokedAt: new Date() },
    select: { id: true },
  });

/** Signs a user out everywhere, or everywhere but in the session `keep`. */
export const revokeAll = (userId: string, keep: string | undefined, tx: Tx) =>
  tx.session.updateMany({
    where: { userId, revokedAt: null, ...(keep && { id: { not: keep } }) },
    data: { revokedAt: new Date() },
  });

/** Rows that ended before `date`. */
export const removeEndedBefore = (date: Date) =>
  db.session.deleteMany({
    where: { OR: [{ expiresAt: { lt: date } }, { revokedAt: { lt: date } }] },
  });
