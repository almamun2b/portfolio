import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { SettingKey } from "@/lib/schemas/settings";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";

// One row of SiteSetting per key; the value is JSON.

/** Undefined when it was never saved. */
export async function read(key: SettingKey): Promise<unknown> {
  const row = await db.siteSetting.findUnique({ where: { key } });
  return row?.value;
}

export const write = (key: SettingKey, value: Prisma.InputJsonValue, tx: Tx) =>
  tx.siteSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });

/** When any of these was last saved. */
export async function lastChange(keys: SettingKey[]): Promise<Date | null> {
  const { _max } = await db.siteSetting.aggregate({
    where: { key: { in: keys } },
    _max: { updatedAt: true },
  });
  return _max.updatedAt;
}
