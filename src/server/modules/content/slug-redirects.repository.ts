import "server-only";
import type { ContentKind } from "@/generated/prisma/client";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";

export const find = (kind: ContentKind, from: string) =>
  db.slugRedirect.findUnique({
    where: { kind_from: { kind, from } },
    select: { to: true },
  });

export const save = (kind: ContentKind, from: string, to: string, tx: Tx) =>
  tx.slugRedirect.upsert({
    where: { kind_from: { kind, from } },
    create: { kind, from, to },
    update: { to },
  });

/** Everything that led to `from` leads to `to`. */
export const redirectAll = (
  kind: ContentKind,
  from: string,
  to: string,
  tx: Tx,
) => tx.slugRedirect.updateMany({ where: { kind, to: from }, data: { to } });

export const removeFrom = (kind: ContentKind, from: string, tx: Tx) =>
  tx.slugRedirect.deleteMany({ where: { kind, from } });

export const removeTo = (kind: ContentKind, to: string, tx: Tx) =>
  tx.slugRedirect.deleteMany({ where: { kind, to } });
