import "server-only";
import type { Embedder } from "@/server/core/ai/models";
import { logger } from "@/server/core/logger";
import { embedQuestion } from "./assistant.embedding";
import { languageOf, type SearchText } from "./assistant.question";
import { PROFILE_ID } from "./assistant.sources";
import * as knowledge from "./knowledge.repository";

/** How many passages of each kind the model reads. */
const SHARES = { fact: 6, post: 4 } as const;

export interface FoundSource extends knowledge.FoundPassage {
  /** Its number in the prompt and in the answer. */
  n: number;
  kind: "fact" | "post";
}

/** The question as a vector; null when that isn't possible, and the words must do. */
async function meaningOf(
  embedder: Embedder | null,
  text: string,
  signal?: AbortSignal,
) {
  if (!embedder) return null;
  try {
    return {
      vector: await embedQuestion(embedder, text, signal),
      model: embedder.id,
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    logger.warn("assistant.embedding_failed", {
      reason: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * What the answer may rest on. Facts and articles have a fixed share each: the
 * articles are long and full of invented shops and people, and in one list
 * they would push out the few passages about the owner.
 *
 * To rerank, sort `facts` and `posts` here with a larger limit above. With this
 * little text it has to earn its extra second in the evals first.
 */
export async function searchKnowledge(
  embedder: Embedder | null,
  { standalone, words }: SearchText,
  signal?: AbortSignal,
): Promise<FoundSource[]> {
  // Without pgvector there is no vector column to compare with.
  const usable = embedder && (await knowledge.hasVectors()) ? embedder : null;
  const query = {
    words,
    meaning: await meaningOf(usable, standalone, signal),
    language: languageOf(standalone),
  };
  const [pinned, facts, posts] = await Promise.all([
    // Who this is about, and how to reach them: nearly every talk needs it.
    knowledge.findPinned([PROFILE_ID, "contact"]),
    knowledge.searchPassages({ ...query, kind: "fact", limit: SHARES.fact }),
    knowledge.searchPassages({ ...query, kind: "post", limit: SHARES.post }),
  ]);
  const known = new Set(pinned.map((passage) => passage.id));
  return [
    ...pinned.map((passage) => ({ ...passage, kind: "fact" as const })),
    ...facts
      .filter((passage) => !known.has(passage.id))
      .map((passage) => ({ ...passage, kind: "fact" as const })),
    ...posts.map((passage) => ({ ...passage, kind: "post" as const })),
  ].map((passage, i) => ({ ...passage, n: i + 1 }));
}
