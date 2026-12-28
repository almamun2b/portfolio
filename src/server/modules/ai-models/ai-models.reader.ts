import "server-only";
import type { ChatModel } from "@/server/core/ai/fallback";
import {
  createChatModel,
  createEmbedder,
  hasKey,
  type Embedder,
} from "@/server/core/ai/models";
import { readModels, readUsableKeys } from "./ai-models.model";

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

export async function getDailyLimit(): Promise<number> {
  return (await readModels()).dailyLimit;
}
