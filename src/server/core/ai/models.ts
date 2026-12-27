import "server-only";
import { wrapLanguageModel, type EmbeddingModel } from "ai";
import { env } from "@/env";
import { firstThatAnswers, type ChatModel } from "./fallback";
import { hasKey, PROVIDERS, splitModelId } from "./providers";

// Which models do the work. The rest of the app asks for "the chat model" and
// "the embedding model" and never names one.

const chatModel = (id: string): ChatModel => {
  const [provider, model] = splitModelId(id);
  // Named after its setting, so logs and the admin say which one it was.
  return wrapLanguageModel({
    model: PROVIDERS[provider].create().languageModel(model),
    middleware: [],
    providerId: provider,
    modelId: model,
  });
};

/** The chat models that have a key, the main one first. */
export const chatModelIds = (): string[] =>
  [...new Set([env.ASSISTANT_CHAT_MODEL, env.ASSISTANT_FALLBACK_MODEL])].filter(
    hasKey,
  );

/** Null without any key. */
export function getChatModel(): ChatModel | null {
  const [first, ...others] = chatModelIds().map(chatModel);
  return first ? firstThatAnswers([first, ...others]) : null;
}

/** The size of the vectors, fixed by the column `assistant.passage.embedding`. */
export const DIMENSIONS = 768;

export interface Embedder {
  model: Exclude<EmbeddingModel, string>;
  /** Vectors of two models can't be compared, so each document notes this. */
  id: string;
}

/** Null without a key: the assistant then searches by words only. */
export function getEmbedder(): Embedder | null {
  const id = env.ASSISTANT_EMBEDDING_MODEL;
  if (!hasKey(id)) return null;
  const [provider, model] = splitModelId(id);
  return {
    model: PROVIDERS[provider].create().embeddingModel(model),
    id: `${id}@${String(DIMENSIONS)}`,
  };
}
