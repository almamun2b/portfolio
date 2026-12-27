import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ChatTurnDTO } from "@/lib/assistant/chat";
import { chatSourcesSchema, contactDraftSchema } from "@/lib/schemas/assistant";

export const turnSelect = {
  id: true,
  question: true,
  answer: true,
  sources: true,
  contact: true,
  rating: true,
} satisfies Prisma.ChatTurnSelect;

export type TurnRow = Prisma.ChatTurnGetPayload<{ select: typeof turnSelect }>;

export const toTurnDTO = (row: TurnRow): ChatTurnDTO => ({
  id: row.id,
  question: row.question,
  answer: row.answer,
  sources: chatSourcesSchema.catch([]).parse(row.sources),
  contact: contactDraftSchema.nullable().catch(null).parse(row.contact),
  rating: row.rating === 1 || row.rating === -1 ? row.rating : null,
});
