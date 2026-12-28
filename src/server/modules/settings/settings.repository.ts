import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { SettingKey } from "@/lib/schemas/settings";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";

// One row of SiteSetting per key; the value is JSON.

/** Undefined when it was never saved. */
export async function read(key: SettingKey, client: Tx = db): Promise<unknown> {
  const row = await client.siteSetting.findUnique({ where: { key } });
  return row?.value;
}

/** Those of these that were saved. */
export const readMany = (keys: SettingKey[]) =>
  db.siteSetting.findMany({ where: { key: { in: keys } } });

export const write = (key: SettingKey, value: Prisma.InputJsonValue, tx: Tx) =>
  tx.siteSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });

/**
 * Until the transaction ends, others that want to change this setting wait. The
 * row itself can't be locked: before the first save there is none.
 */
export const lock = (key: SettingKey, tx: Tx) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`setting:${key}`}))`;

/** False when it was not there. */
export async function remove(key: SettingKey, tx: Tx): Promise<boolean> {
  const { count } = await tx.siteSetting.deleteMany({ where: { key } });
  return count > 0;
}

/** When any of these was last saved. */
export async function lastChange(keys: SettingKey[]): Promise<Date | null> {
  const { _max } = await db.siteSetting.aggregate({
    where: { key: { in: keys } },
    _max: { updatedAt: true },
  });
  return _max.updatedAt;
}
