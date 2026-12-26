import "server-only";
import type { Prisma, UserStatus } from "@/generated/prisma/client";
import type { UserListParams } from "@/lib/schemas/users";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import { QueryBuilder } from "query-builder-prisma";
import { USER_SEARCHABLE_FIELDS } from "./users.constants";
import { userSelect, type UserRow } from "./users.model";

export async function findPage(params: UserListParams) {
  const { data, meta } = await new QueryBuilder(db.user)
    .search({
      searchText: params.searchTerm,
      fields: [...USER_SEARCHABLE_FIELDS],
    })
    .filter({ status: params.status })
    .orderBy([{ [params.sortBy]: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(userSelect)
    .executeWithMeta();
  return { rows: data as UserRow[], meta };
}

export const findById = (id: string) =>
  db.user.findUnique({ where: { id }, select: userSelect });

/** Who is signed in: what the frame of the admin shows and the guards check. */
export const findAccount = (id: string) =>
  db.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      image: { select: { url: true } },
    },
  });

export async function emailExists(email: string): Promise<boolean> {
  return (await db.user.count({ where: { email } })) > 0;
}

/** Holds the password hash, so it is only for checking a password. */
export const findCredentials = (where: { id: string } | { email: string }) =>
  db.user.findUnique({
    where,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      passwordHash: true,
    },
  });

export const count = (status?: UserStatus) =>
  db.user.count({ where: { status } });

export const create = (data: Prisma.UserCreateInput, tx: Tx) =>
  tx.user.create({ data, select: userSelect });

export const update = (
  id: string,
  data: Prisma.UserUncheckedUpdateInput,
  client: Tx = db,
) => client.user.update({ where: { id }, data, select: userSelect });

/** The user's sessions go with the row. */
export const remove = (id: string, tx: Tx) =>
  tx.user.delete({ where: { id }, select: { id: true } });

/** The ids of the active admins. Their rows stay locked until the transaction ends. */
export async function lockActiveAdmins(tx: Tx): Promise<string[]> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "User"
    WHERE "status" = 'ACTIVE' AND "role" = 'ADMIN'
    ORDER BY "id" FOR UPDATE`;
  return rows.map(({ id }) => id);
}
