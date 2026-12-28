import "server-only";
import { APICallError, embed, embedMany, RetryError } from "ai";
import type { SyncStop } from "@/lib/assistant/admin";
import { DIMENSIONS, type Embedder } from "@/server/core/ai/models";
import { problemOf } from "@/server/core/ai/problem";
import type { Passage } from "./split";

// Turning text into vectors. Gemini's embedding model wants to be told in the
// text itself what it is for: a question and the passage that answers it are
// written very differently, and this brings them together.

/** How long to leave a company alone that is busy, in seconds. */
const BUSY = 15;
/** The free quota counts by the minute. */
const MINUTE = 60;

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

/**
 * Why Google gave no vectors, and whether it is worth asking again. It says
 * with a refusal which limit was hit (by the minute or by the day) and for how
 * many seconds.
 */
export function stopOf(error: unknown): SyncStop {
  if (RetryError.isInstance(error)) return stopOf(error.lastError);
  const message = problemOf(error, "google");
  if (!APICallError.isInstance(error))
    return error instanceof Error && error.name === "TimeoutError"
      ? { reason: "busy", retryIn: BUSY, message }
      : { reason: "error", message };
  const said = error.responseBody ?? "";
  if (error.statusCode !== 429)
    return error.isRetryable
      ? { reason: "busy", retryIn: BUSY, message }
      : { reason: "error", message };
  if (said.includes("PerDay")) return { reason: "day", message };
  const seconds = /"retryDelay":\s*"([\d.]+)s"/.exec(said)?.[1];
  return {
    reason: "minute",
    retryIn: seconds ? Math.min(Math.ceil(Number(seconds)) + 1, 120) : MINUTE,
    message,
  };
}

/** Asks once: who calls knows better than the SDK how long to wait. Another way of writing a passage needs another `Embedder.id`. */
export async function embedPassages(
  { model }: Embedder,
  passages: Passage[],
): Promise<number[][]> {
  const { embeddings } = await embedMany({
    ...options,
    model,
    values: passages.map((p) => `title: ${p.heading} | text: ${p.content}`),
    maxParallelCalls: 1,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(30_000),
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
