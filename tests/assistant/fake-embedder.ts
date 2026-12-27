import { MockEmbeddingModelV4 } from "ai/test";
import type { Embedder } from "@/server/core/ai/models";
import { vectorOf } from "./vector-of";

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
