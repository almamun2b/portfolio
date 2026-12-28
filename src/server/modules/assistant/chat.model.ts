import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { ConversationDTO, QuestionDTO } from "@/lib/assistant/admin";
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

const ratingOf = (value: number | null) =>
  value === 1 || value === -1 ? value : null;

export const toTurnDTO = (row: TurnRow): ChatTurnDTO => ({
  id: row.id,
  question: row.question,
  answer: row.answer,
  sources: chatSourcesSchema.catch([]).parse(row.sources),
  contact: contactDraftSchema.nullable().catch(null).parse(row.contact),
  rating: ratingOf(row.rating),
});

// ---- admin -----------------------------------------------------------------

export const questionSelect = {
  id: true,
  conversationId: true,
  question: true,
  answer: true,
  outcome: true,
  rating: true,
  createdAt: true,
} satisfies Prisma.ChatTurnSelect;

export const toQuestionDTO = (
  row: Prisma.ChatTurnGetPayload<{ select: typeof questionSelect }>,
): QuestionDTO => ({
  ...row,
  rating: ratingOf(row.rating),
  createdAt: row.createdAt.toISOString(),
});

/** Never the token's hash. */
export const conversationSelect = {
  id: true,
  createdAt: true,
  expiresAt: true,
  turns: {
    orderBy: { createdAt: "asc" },
    select: {
      ...turnSelect,
      outcome: true,
      createdAt: true,
      model: true,
      promptVersion: true,
      inputTokens: true,
      outputTokens: true,
      searchMs: true,
      firstWordMs: true,
      totalMs: true,
    },
  },
} satisfies Prisma.ChatConversationSelect;

export const toConversationDTO = ({
  turns,
  ...row
}: Prisma.ChatConversationGetPayload<{
  select: typeof conversationSelect;
}>): ConversationDTO => ({
  id: row.id,
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt.toISOString(),
  turns: turns.map((turn) => ({
    ...turn,
    ...toTurnDTO(turn),
    createdAt: turn.createdAt.toISOString(),
  })),
});

/** What the last run left undone, and why. */
export const lastRunSchema = z
  .object({
    waiting: z.number().catch(0),
    stopped: z
      .object({
        reason: z.enum(["minute", "day", "busy", "time", "error"]),
        retryIn: z.number().optional(),
        message: z.string().optional(),
      })
      .optional()
      .catch(undefined),
  })
  .catch({ waiting: 0, stopped: undefined });
