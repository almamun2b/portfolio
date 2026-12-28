import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { splitModelId, type ProviderName } from "@/lib/assistant/models";
import type { ChatModel } from "@/server/core/ai/fallback";
import {
  createChatModel,
  createEmbedder,
  hasKey,
  type Embedder,
} from "@/server/core/ai/models";
import { CACHE_TAGS } from "@/server/core/cache";
import { readKeys, readModels, readUsableKeys } from "./ai-models.model";

// What the assistant itself works with. Nobody asks for these from outside, so
// they don't check who is asking; what an admin may see and change is in
// ai-models.service.ts.

/** The chosen models that have a key, the main one first. */
export async function getChatModelIds(): Promise<string[]> {
  const [{ models }, keys] = await Promise.all([
    readModels(),
    readUsableKeys(),
  ]);
  return models.filter((id) => hasKey(id, keys));
}

/** What answers a question. No model without a key; no embedder without Google's. */
export async function getModels(): Promise<{
  chat: ChatModel | null;
  embedder: Embedder | null;
}> {
  const [{ models }, keys] = await Promise.all([
    readModels(),
    readUsableKeys(),
  ]);
  return {
    chat: createChatModel(models, keys),
    embedder: createEmbedder(keys),
  };
}

/**
 * Who gets the visitors' questions, for the privacy page: the companies of the
 * chosen models, and Google for the search by meaning. A key counts as soon as
 * it is saved, whether or not it can be opened here: a build has no AUTH_SECRET.
 */
export async function getModelCompanies(): Promise<ProviderName[]> {
  "use cache";
  cacheTag(CACHE_TAGS.SETTINGS);
  cacheLife("days");
  const [{ models }, keys] = await Promise.all([readModels(), readKeys()]);
  const withKey = new Set(
    keys.flatMap(({ provider, state }) => (state === "none" ? [] : provider)),
  );
  const chosen = models.flatMap((id) => splitModelId(id)?.[0] ?? []);
  return [...new Set<ProviderName>([...chosen, "google"])].filter((provider) =>
    withKey.has(provider),
  );
}

export async function getDailyLimit(): Promise<number> {
  return (await readModels()).dailyLimit;
}
