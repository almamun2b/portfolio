import { z } from "zod";
import { OUTCOMES } from "@/lib/assistant/admin";
import { MAX_QUESTION } from "@/lib/assistant/chat";
import { idSchema, listBase, sortByParam, sortOrder } from "./common";

export const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Write a question.")
    .max(MAX_QUESTION, `Keep it under ${MAX_QUESTION} characters.`),
});

/** 1 helpful, -1 not helpful, null takes it back. */
export const rateSchema = z.object({
  turnId: z.string().min(1).max(64),
  rating: z.union([z.literal(1), z.literal(-1), z.null()]),
});

/** What the model fills in when it offers the contact form. Cut, not refused: the visitor reads it before sending. */
export const contactDraftSchema = z.object({
  subject: z.string().transform((text) => text.trim().slice(0, 120)),
  message: z.string().transform((text) => text.trim().slice(0, 1000)),
});

export const chatSourcesSchema = z.array(
  z.object({ n: z.number(), title: z.string(), url: z.string() }),
);

// ---- admin -----------------------------------------------------------------

export const QUESTION_SORT_KEYS = ["createdAt", "outcome", "rating"] as const;

export const questionListParamsSchema = z.object({
  ...listBase,
  outcome: z.enum(OUTCOMES).optional().catch(undefined),
  rating: z.enum(["helpful", "not-helpful"]).optional().catch(undefined),
  sortBy: sortByParam(QUESTION_SORT_KEYS, "createdAt"),
  sortOrder,
});
export type QuestionListParams = z.output<typeof questionListParamsSchema>;

export const conversationIdSchema = z.object({ id: idSchema });

export const updateKnowledgeSchema = z.object({});
