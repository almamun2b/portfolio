import "server-only";
import {
  createUIMessageStream,
  streamText,
  type UIMessageStreamWriter,
} from "ai";
import type { AssistantMessage, ContactDraft } from "@/lib/assistant/chat";
import { citedSources, type ChatSource } from "@/lib/assistant/citations";
import { contactDraftSchema } from "@/lib/schemas/assistant";
import type { ChatOutcome } from "@/generated/prisma/client";
import type { ChatModel } from "@/server/core/ai/fallback";
import type { Embedder } from "@/server/core/ai/models";
import { logger } from "@/server/core/logger";
import {
  buildInstructions,
  buildMessages,
  PROMPT_VERSION,
  TOOLS,
} from "./assistant.prompt";
import { languageOf, toSearchText, type Exchange } from "./assistant.question";
import { searchKnowledge } from "./assistant.search";

export interface Answer {
  text: string;
  /** The passages it cites, not all it was given. */
  sources: ChatSource[];
  contact: ContactDraft | null;
  outcome: ChatOutcome;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  searchMs: number | null;
  firstWordMs: number | null;
  totalMs: number;
}

export interface AnswerRequest {
  question: string;
  history: readonly Exchange[];
  owner: { name: string; shortName: string };
  model: ChatModel;
  embedder: Embedder | null;
  /** Aborts when the visitor presses Stop or leaves. */
  signal: AbortSignal;
}

/** Said when the model only opened the form, or said nothing at all. */
const HANDOVER = {
  en: (name: string) =>
    `This site doesn't say. You can ask ${name} directly: I have started a message for you.`,
  bn: (name: string) =>
    `এই সাইটে এটা লেখা নেই। আপনি সরাসরি ${name}-কে জিজ্ঞেস করতে পারেন: আপনার জন্য একটা মেসেজ শুরু করে দিয়েছি।`,
};
const FAILED = "Something went wrong on my side. Please try again.";
const TEXT_ID = "answer";

/** The same for every model; the test in Settings uses them too. */
export const ANSWER_SETTINGS = {
  reasoning: "minimal",
  // Includes what it thinks before it writes, which some models always do.
  maxOutputTokens: 3_000,
} as const;

type Writer = UIMessageStreamWriter<AssistantMessage>;

/** Searches, asks the model, and passes its words on as they come. Fills `answer` on the way, so what was said before a failure is known. */
async function writeAnswer(
  request: AnswerRequest,
  answer: Answer,
  writer: Writer,
  since: () => number,
): Promise<void> {
  const { question, history, owner, model, embedder, signal } = request;
  const search = await toSearchText(model, question, history, signal);
  const found = await searchKnowledge(embedder, search, signal);
  answer.searchMs = since();
  const sources = found.map(({ n, heading, url }) => ({
    n,
    title: heading,
    url,
  }));
  writer.write({ type: "data-sources", data: sources });

  const result = streamText({
    model,
    instructions: buildInstructions(owner),
    messages: buildMessages(
      question,
      found,
      history,
      new Date().toISOString().slice(0, 10),
    ),
    tools: TOOLS,
    ...ANSWER_SETTINGS,
    maxRetries: 1,
    abortSignal: signal,
    timeout: { totalMs: 45_000, chunkMs: 15_000 },
    onError: () => undefined,
  });

  const say = (delta: string) => {
    if (!answer.text) {
      answer.firstWordMs = since();
      writer.write({ type: "text-start", id: TEXT_ID });
    }
    answer.text += delta;
    answer.sources = citedSources(answer.text, sources);
    writer.write({ type: "text-delta", id: TEXT_ID, delta });
  };
  for await (const part of result.stream) {
    if (part.type === "text-delta" && part.text) say(part.text);
    else if (part.type === "tool-call") {
      const draft = contactDraftSchema.safeParse(part.input);
      if (draft.success) answer.contact = draft.data;
    } else if (part.type === "finish-step") {
      answer.model = part.response.modelId;
      answer.inputTokens = part.usage.inputTokens ?? null;
      answer.outputTokens = part.usage.outputTokens ?? null;
    } else if (part.type === "error") throw part.error;
    else if (part.type === "abort") throw new Error("The answer was cut off.");
  }
  if (!answer.text.trim()) {
    if (!answer.contact) throw new Error("The model said nothing.");
    say(HANDOVER[languageOf(question)](owner.shortName));
  }
  writer.write({ type: "text-end", id: TEXT_ID });
  if (answer.contact)
    writer.write({ type: "data-contact", data: answer.contact });
  answer.outcome = answer.sources.length ? "ANSWERED" : "UNANSWERED";
}

/**
 * The stream for the chat window. `onDone` gets every answer, whole or not,
 * before the stream ends: a server that is switched off right after the last
 * word would otherwise lose it.
 */
export function streamAnswer(
  id: string,
  request: AnswerRequest,
  onDone: (answer: Answer) => Promise<void>,
) {
  return createUIMessageStream<AssistantMessage>({
    execute: async ({ writer }) => {
      const started = performance.now();
      const since = () => Math.round(performance.now() - started);
      const answer: Answer = {
        text: "",
        sources: [],
        contact: null,
        outcome: "FAILED",
        model: null,
        inputTokens: null,
        outputTokens: null,
        searchMs: null,
        firstWordMs: null,
        totalMs: 0,
      };
      writer.write({ type: "start", messageId: id });
      let failure: unknown;
      try {
        await writeAnswer(request, answer, writer, since);
      } catch (error) {
        failure = error;
        if (request.signal.aborted) answer.outcome = "STOPPED";
        else logger.error("assistant.answer_failed", error);
      }
      answer.totalMs = since();
      logger.info("assistant.answered", {
        outcome: answer.outcome,
        model: answer.model,
        prompt: PROMPT_VERSION,
        sources: answer.sources.length,
        handedOver: answer.contact !== null,
        inputSize: answer.inputTokens,
        outputSize: answer.outputTokens,
        searchMs: answer.searchMs,
        firstWordMs: answer.firstWordMs,
        ms: answer.totalMs,
      });
      await onDone(answer);
      if (failure && !request.signal.aborted)
        writer.write({ type: "error", errorText: FAILED });
      else writer.write({ type: "finish" });
      writer.setOutcome({ status: failure ? "failed" : "completed" });
    },
    onError: () => FAILED,
  });
}
