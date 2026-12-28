import "server-only";
import { wrapLanguageModel, type EmbeddingModel } from "ai";
import { splitModelId, type ProviderName } from "@/lib/assistant/models";
import { firstThatAnswers, type ChatModel } from "./fallback";
import { withoutExtras } from "./plain-request";
import { googleEmbedding, languageModel } from "./providers";

// Makes models out of names and keys. Which ones do the work is chosen in
// Settings › AI models (src/server/modules/ai-models).

// Most models have no "minimal" thinking; the packages then take the next level
// and would say so in the log at every question.
globalThis.AI_SDK_LOG_WARNINGS = false;

export type Keys = Partial<Record<ProviderName, string>>;

export const hasKey = (id: string, keys: Keys): boolean => {
  const [provider] = splitModelId(id) ?? [];
  return provider !== undefined && Boolean(keys[provider]);
};

function chatModel(id: string, keys: Keys): ChatModel | null {
  const [provider, model] = splitModelId(id) ?? [];
  const key = provider && keys[provider];
  if (!key || !model) return null;
  return wrapLanguageModel({
    model: languageModel(provider, model, key),
    middleware: withoutExtras,
    // Named after its setting, so logs and the admin say which one it was.
    providerId: provider,
    modelId: model,
  });
}

/** One model out of these, in this order. Null when none of them has a key. */
export function createChatModel(
  ids: readonly string[],
  keys: Keys,
): ChatModel | null {
  const [first, ...others] = [...new Set(ids)]
    .map((id) => chatModel(id, keys))
    .filter((model) => model !== null);
  return first ? firstThatAnswers([first, ...others]) : null;
}

/** The size of the vectors, fixed by the column `assistant.passage.embedding`. */
export const DIMENSIONS = 768;
/** Not a setting: another model's vectors would mean embedding the whole site again. */
const EMBEDDING_MODEL = "gemini-embedding-2";

export interface Embedder {
  model: Exclude<EmbeddingModel, string>;
  /** Vectors of two models can't be compared, so each document notes this. */
  id: string;
}

/** Null without Google's key: the assistant then searches by words only. */
export const createEmbedder = ({ google }: Keys): Embedder | null =>
  google
    ? {
        model: googleEmbedding(EMBEDDING_MODEL, google),
        id: `google:${EMBEDDING_MODEL}@${String(DIMENSIONS)}`,
      }
    : null;
