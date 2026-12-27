import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/core/db";
import { turnSelect } from "./chat.model";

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

/** Saves a turn, and starts the conversation with it. Nothing is stored for a visitor who only looks. */
export const addTurn = (
  tokenHash: string,
  expiresAt: Date,
  { contact, ...turn }: NewTurn,
) => {
  const turns = {
    create: { ...turn, contact: contact ?? Prisma.DbNull },
  };
  return db.chatConversation.upsert({
    where: { tokenHash },
    create: { tokenHash, expiresAt, turns },
    update: { expiresAt, lastMessageAt: new Date(), turns },
    select: { id: true },
  });
};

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
