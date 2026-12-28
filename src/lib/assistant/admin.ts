import type { ChatTurnDTO } from "./chat";

// What the admin sees of the assistant.

export const OUTCOMES = [
  "ANSWERED",
  "UNANSWERED",
  "STOPPED",
  "FAILED",
] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** One question in the list. */
export interface QuestionDTO {
  id: string;
  conversationId: string;
  question: string;
  answer: string;
  outcome: Outcome;
  rating: ChatTurnDTO["rating"];
  createdAt: string;
}

/** One question with everything that is known about its answer. */
export interface ConversationTurnDTO extends ChatTurnDTO {
  outcome: Outcome;
  createdAt: string;
  model: string | null;
  promptVersion: string;
  inputTokens: number | null;
  outputTokens: number | null;
  searchMs: number | null;
  firstWordMs: number | null;
  totalMs: number | null;
}

export interface ConversationDTO {
  id: string;
  createdAt: string;
  expiresAt: string;
  turns: ConversationTurnDTO[];
}

/** What a model answered when it was tried out in Settings. */
export interface ModelCheckDTO {
  text: string;
  firstWordMs: number;
  totalMs: number;
}

export interface AssistantStatusDTO {
  /** Those with a key, the main one first. */
  models: string[];
  embedding: string | null;
  /** Whether the database has pgvector. */
  vectors: boolean;
  documents: number;
  passages: number;
  /** Documents that can't be found by meaning yet. */
  waiting: number;
  running: boolean;
  updatedAt: string | null;
  /** What went wrong in the last run. */
  problem: string | null;
  usage: {
    days: number;
    questions: number;
    unanswered: number;
    failed: number;
    notHelpful: number;
    inputTokens: number;
    outputTokens: number;
  };
}
