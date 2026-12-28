import { APICallError } from "ai";
import { MockEmbeddingModelV4 } from "ai/test";
import type { Embedder } from "@/server/core/ai/models";
import { vectorOf } from "./vector-of";

/** What Google sends when a free quota is used up. */
export const quotaError = (per: "Minute" | "Day", retryDelay = "0.01s") =>
  new APICallError({
    message: "You exceeded your current quota",
    url: "https://example.com",
    requestBodyValues: {},
    statusCode: 429,
    responseBody: JSON.stringify({
      error: {
        code: 429,
        status: "RESOURCE_EXHAUSTED",
        details: [
          {
            violations: [
              {
                quotaId: `EmbedContentRequestsPer${per}PerUserPerProjectPerModel-FreeTier`,
              },
            ],
          },
          { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay },
        ],
      },
    }),
  });

/** Counts what it embeds. After `quota` passages it answers with `refusal`. */
export function fakeEmbedder(
  id = "fake@768",
  quota = Infinity,
  refusal: Error = quotaError("Day"),
) {
  const seen: string[] = [];
  const state = { quota, refused: 0 };
  const model = new MockEmbeddingModelV4({
    maxEmbeddingsPerCall: 100,
    doEmbed: ({ values }) => {
      if (seen.length + values.length > state.quota) {
        state.refused += 1;
        return Promise.reject(refusal);
      }
      seen.push(...values);
      return Promise.resolve({
        embeddings: values.map(vectorOf),
        warnings: [],
      });
    },
  });
  return { embedder: { model, id } satisfies Embedder, seen, state };
}
