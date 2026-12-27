import "server-only";
import { embed, embedMany } from "ai";
import { DIMENSIONS, type Embedder } from "@/server/core/ai/models";
import type { Passage } from "./split";

// Turning text into vectors. Gemini's embedding model wants to be told in the
// text itself what it is for: a question and the passage that answers it are
// written very differently, and this brings them together.

const options = {
  dimensions: DIMENSIONS,
  providerOptions: { google: { outputDimensionality: DIMENSIONS } },
};

function checked(vector: number[]): number[] {
  if (vector.length !== DIMENSIONS)
    throw new Error(
      `The embedding model gave ${vector.length} numbers instead of ${DIMENSIONS}.`,
    );
  return vector;
}

export async function embedPassages(
  { model }: Embedder,
  passages: Passage[],
): Promise<number[][]> {
  const { embeddings } = await embedMany({
    ...options,
    model,
    values: passages.map((p) => `title: ${p.heading} | text: ${p.content}`),
    maxParallelCalls: 1,
    maxRetries: 2,
    abortSignal: AbortSignal.timeout(60_000),
  });
  return embeddings.map(checked);
}

export async function embedQuestion(
  { model }: Embedder,
  question: string,
  signal?: AbortSignal,
): Promise<number[]> {
  const late = AbortSignal.timeout(4_000);
  const { embedding } = await embed({
    ...options,
    model,
    value: `task: search result | query: ${question}`,
    maxRetries: 1,
    abortSignal: signal ? AbortSignal.any([signal, late]) : late,
  });
  return checked(embedding);
}
