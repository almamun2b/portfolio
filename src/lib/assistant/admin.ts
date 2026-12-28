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

/** How much of the published site the assistant can find. */
export interface KnowledgeProgress {
  documents: number;
  /** Of these, the ones that are new, changed, or not found by meaning yet. */
  waiting: number;
  /** Documents are cut into passages; a long article has seventy. */
  passages: number;
  /** Passages that are done. */
  ready: number;
}

/** Why an update ended before everything was done. */
export interface SyncStop {
  reason:
    | "minute" // the quota of this minute
    | "day" // the quota of today
    | "busy" // the company has a problem, or is slow
    | "time" // this run had its share of time
    | "error"; // it won't work without someone doing something
  /** Seconds after which it is worth going on. */
  retryIn?: number | undefined;
  message?: string | undefined;
}

export interface AssistantStatusDTO extends KnowledgeProgress {
  /** Those with a key, the main one first. */
  models: string[];
  embedding: string | null;
  /** Whether the database has pgvector. */
  vectors: boolean;
  /** Documents that are still known, but no longer published. */
  gone: number;
  running: boolean;
  updatedAt: string | null;
  /** Why the last run left something undone. */
  stopped: SyncStop | null;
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
