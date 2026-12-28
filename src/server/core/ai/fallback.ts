import "server-only";
import { wrapLanguageModel } from "ai";
import { logger } from "@/server/core/logger";
import { messageOf } from "./problem";

export type ChatModel = ReturnType<typeof wrapLanguageModel>;
type StreamResult = Awaited<ReturnType<ChatModel["doStream"]>>;
type Part = StreamResult["stream"] extends ReadableStream<infer P> ? P : never;

/** How long a model may take to begin before the next one gets the question. */
const START_WITHIN = 9_000;

/** What comes before the first word. */
const PREAMBLE = new Set<Part["type"]>([
  "stream-start",
  "response-metadata",
  "raw",
]);

/**
 * Reads up to the first real part, so a failure shows while nobody has seen
 * anything yet. Not every company says which model it is, and the SDK would then
 * name the first of the list, so `modelId` is added where it is missing.
 */
async function begun(
  result: StreamResult,
  modelId: string,
): Promise<StreamResult> {
  const reader = result.stream.getReader();
  const waiting: Part[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value.type === "error") {
      await reader.cancel().catch(() => undefined);
      throw value.error;
    }
    waiting.push(value);
    if (!PREAMBLE.has(value.type)) break;
  }
  const named = waiting.some(
    (part) => part.type === "response-metadata" && part.modelId,
  );
  if (!named) {
    const first = waiting.findIndex(({ type }) => type !== "stream-start");
    waiting.splice(first < 0 ? waiting.length : first, 0, {
      type: "response-metadata",
      modelId,
    });
  }
  const stream = new ReadableStream<Part>({
    async pull(controller) {
      const next = waiting.shift();
      if (next) {
        controller.enqueue(next);
        return;
      }
      const { done, value } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel: (reason) => reader.cancel(reason),
  });
  return { ...result, stream };
}

/** Runs `work` and gives up after `limit`, unless it began in time. */
async function inTime<T>(
  outer: AbortSignal | undefined,
  limit: number,
  work: (signal: AbortSignal) => PromiseLike<T>,
): Promise<T> {
  const late = new AbortController();
  const timer = setTimeout(() => {
    late.abort(new Error(`No answer within ${String(limit)} ms.`));
  }, limit);
  try {
    return await work(
      outer ? AbortSignal.any([outer, late.signal]) : late.signal,
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One model out of several: each question goes to the first that can begin an
 * answer. Once words have arrived it stays with that model, because the answer
 * of another one can't go on where this one stopped.
 */
export function firstThatAnswers(
  models: readonly [ChatModel, ...ChatModel[]],
  limit = START_WITHIN,
): ChatModel {
  const [first] = models;
  const attempt = async <T>(
    outer: AbortSignal | undefined,
    work: (model: ChatModel, signal: AbortSignal) => PromiseLike<T>,
  ): Promise<T> => {
    let failure: unknown;
    for (const model of models) {
      try {
        return await inTime(outer, limit, (signal) => work(model, signal));
      } catch (error) {
        // The visitor pressed Stop: nobody waits for another model.
        if (outer?.aborted) throw error;
        failure = error;
        logger.warn("ai.model_failed", {
          model: `${model.provider}:${model.modelId}`,
          reason: messageOf(error),
        });
      }
    }
    throw failure;
  };

  return wrapLanguageModel({
    model: first,
    middleware: {
      specificationVersion: "v4",
      wrapStream: ({ params }) =>
        attempt(params.abortSignal, async (model, abortSignal) =>
          begun(
            await model.doStream({ ...params, abortSignal }),
            model.modelId,
          ),
        ),
      wrapGenerate: ({ params }) =>
        attempt(params.abortSignal, async (model, abortSignal) => {
          const result = await model.doGenerate({ ...params, abortSignal });
          const modelId = result.response?.modelId ?? model.modelId;
          return { ...result, response: { ...result.response, modelId } };
        }),
    },
  });
}
