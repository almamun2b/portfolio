import { MockEmbeddingModelV4 } from "ai/test";
import type { Embedder } from "@/server/core/ai/models";

const SIZE = 768;

/**
 * Same words, close vectors: every word turns on one place. Enough to test
 * that the search is wired up; how good real vectors are is for the evals.
 */
export function vectorOf(text: string): number[] {
  const vector = new Array<number>(SIZE).fill(0);
  for (const word of text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []) {
    let hash = 7;
    for (const char of word)
      hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % SIZE;
    vector[hash] = (vector[hash] ?? 0) + 1;
  }
  const length = Math.hypot(...vector) || 1;
  return vector.map((n) => n / length);
}

/** Counts what it embeds, and can run out of quota. */
export function fakeEmbedder(id = "fake@768", quota = Infinity) {
  const seen: string[] = [];
  const model = new MockEmbeddingModelV4({
    maxEmbeddingsPerCall: 100,
    doEmbed: ({ values }) => {
      if (seen.length + values.length > quota)
        return Promise.reject(new Error("quota exceeded"));
      seen.push(...values);
      return Promise.resolve({
        embeddings: values.map(vectorOf),
        warnings: [],
      });
    },
  });
  return { embedder: { model, id } satisfies Embedder, seen };
}
