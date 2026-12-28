import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { QueryBuilder } from "query-builder-prisma";
import type { QuestionListParams } from "@/lib/schemas/assistant";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import { conversationSelect, questionSelect, turnSelect } from "./chat.model";

// The visitors' conversations. Found by the hash of the token in the visitor's
// cookie, so nobody who reads the database can open one as that visitor.

/** Null when it doesn't exist or ran out. */
export const findConversation = (tokenHash: string, turns: number) =>
  db.chatConversation.findFirst({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    select: {
      id: true,
      turns: {
        select: turnSelect,
        orderBy: { createdAt: "desc" },
        take: turns,
      },
    },
  });

export type NewTurn = Omit<
  Prisma.ChatTurnUncheckedCreateInput,
  "conversationId" | "sources" | "contact"
> & { sources: Prisma.InputJsonValue; contact: Prisma.InputJsonValue | null };

/**
 * Saves a turn, and starts the conversation with it. Nothing is stored for a
 * visitor who only looks. The conversation is written on its own, not with the
 * turn inside it: only then does Postgres settle it (`ON CONFLICT`) when a
 * stopped answer and the next one are both the first to be saved.
 */
export const addTurn = (
  tokenHash: string,
  expiresAt: Date,
  { contact, ...turn }: NewTurn,
) =>
  db.$transaction([
    db.chatConversation.upsert({
      where: { tokenHash },
      create: { tokenHash, expiresAt },
      update: { expiresAt, lastMessageAt: new Date() },
      select: { id: true },
    }),
    db.chatTurn.create({
      data: {
        ...turn,
        contact: contact ?? Prisma.DbNull,
        conversation: { connect: { tokenHash } },
      },
      select: { id: true },
    }),
  ]);

/** False when this conversation has no such turn. */
export async function rateTurn(
  tokenHash: string,
  turnId: string,
  rating: number | null,
): Promise<boolean> {
  const { count } = await db.chatTurn.updateMany({
    where: { id: turnId, conversation: { tokenHash } },
    data: { rating },
  });
  return count > 0;
}

export const removeConversation = (tokenHash: string) =>
  db.chatConversation.deleteMany({ where: { tokenHash } });

export const removeExpired = () =>
  db.chatConversation.deleteMany({ where: { expiresAt: { lte: new Date() } } });

// ---- admin -----------------------------------------------------------------

const RATINGS = { helpful: 1, "not-helpful": -1 } as const;

export async function findTurnPage(params: QuestionListParams) {
  const { data, meta } = await new QueryBuilder(db.chatTurn)
    .search({
      searchText: params.searchTerm,
      fields: ["question", "answer"],
    })
    .filter({
      outcome: params.outcome,
      rating: params.rating && RATINGS[params.rating],
    })
    .orderBy([{ [params.sortBy]: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(questionSelect)
    .executeWithMeta();
  return { rows: data, meta };
}

export const findConversationById = (id: string) =>
  db.chatConversation.findUnique({ where: { id }, select: conversationSelect });

/** False when there is no such conversation. */
export async function removeConversationById(
  id: string,
  tx: Tx,
): Promise<boolean> {
  const { count } = await tx.chatConversation.deleteMany({ where: { id } });
  return count > 0;
}

export async function countUsage(since: Date) {
  const where = { createdAt: { gte: since } };
  const [byOutcome, notHelpful] = await Promise.all([
    db.chatTurn.groupBy({
      by: ["outcome"],
      where,
      _count: true,
      _sum: { inputTokens: true, outputTokens: true },
    }),
    db.chatTurn.count({ where: { ...where, rating: -1 } }),
  ]);
  const of = (outcome: string) =>
    byOutcome.find((row) => row.outcome === outcome)?._count ?? 0;
  const sum = (key: "inputTokens" | "outputTokens") =>
    byOutcome.reduce((total, row) => total + (row._sum[key] ?? 0), 0);
  return {
    questions: byOutcome.reduce((total, row) => total + row._count, 0),
    unanswered: of("UNANSWERED"),
    failed: of("FAILED"),
    notHelpful,
    inputTokens: sum("inputTokens"),
    outputTokens: sum("outputTokens"),
  };
}
