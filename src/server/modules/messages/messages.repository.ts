import "server-only";
import type { MessageStatus, Prisma } from "@/generated/prisma/client";
import type { MessageListParams } from "@/lib/schemas/messages";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import { QueryBuilder } from "query-builder-prisma";
import { MESSAGE_SEARCHABLE_FIELDS } from "./messages.constants";
import { messageSelect } from "./messages.model";

export async function findPage(params: MessageListParams) {
  const { data, meta } = await new QueryBuilder(db.message)
    .search({
      searchText: params.searchTerm,
      fields: [...MESSAGE_SEARCHABLE_FIELDS],
    })
    .filter({ status: params.status })
    .orderBy([{ [params.sortBy]: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(messageSelect)
    .executeWithMeta();
  return { rows: data, meta };
}

export const findById = (id: string) =>
  db.message.findUnique({ where: { id }, select: messageSelect });

/** Those of the messages that exist, and only in one of `statuses` when given. */
export const findByIds = (
  ids: string[],
  statuses: readonly MessageStatus[] | undefined,
  tx: Tx,
) =>
  tx.message.findMany({
    where: {
      id: { in: ids },
      ...(statuses && { status: { in: [...statuses] } }),
    },
    select: { id: true, status: true, email: true },
  });

export const create = (data: Prisma.MessageCreateInput) =>
  db.message.create({ data, select: { id: true } });

export const setStatus = (id: string, status: MessageStatus, tx: Tx) =>
  tx.message.update({
    where: { id },
    data: { status },
    select: messageSelect,
  });

export const setStatuses = (ids: string[], status: MessageStatus, tx: Tx) =>
  tx.message.updateMany({ where: { id: { in: ids } }, data: { status } });

export const remove = (ids: string[], tx: Tx) =>
  tx.message.deleteMany({ where: { id: { in: ids } } });

export const count = (status?: MessageStatus) =>
  db.message.count({ where: { status } });
