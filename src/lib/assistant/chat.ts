import type { UIMessage } from "ai";
import type { ChatSource } from "./citations";

// What /api/chat and the chat window say to each other.

/** The message the visitor could send. They read it, change it, and send it themselves. */
export interface ContactDraft {
  subject: string;
  message: string;
}

/** A streamed answer: its text, and beside it the passages it may cite and the message it offers. */
export type AssistantMessage = UIMessage<
  never,
  { sources: ChatSource[]; contact: ContactDraft }
>;

/** One earlier question with its answer. */
export interface ChatTurnDTO {
  id: string;
  question: string;
  answer: string;
  sources: ChatSource[];
  contact: ContactDraft | null;
  rating: 1 | -1 | null;
}

export interface ChatStateDTO {
  /** False without a key, or while it is turned off. */
  available: boolean;
  turns: ChatTurnDTO[];
}

export const CHAT_API = "/api/chat";

/** Letters in one question. */
export const MAX_QUESTION = 500;
