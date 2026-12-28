import "server-only";
import { APICallError, type LanguageModelMiddleware } from "ai";

type Params = Parameters<
  NonNullable<LanguageModelMiddleware["wrapStream"]>
>[0]["params"];

/** "I don't understand this request", which is also how a model without tools says no. */
const NOT_UNDERSTOOD: readonly (number | undefined)[] = [400, 404, 422];

async function attempt<T>(
  params: Params,
  send: (params: Params) => PromiseLike<T>,
): Promise<T> {
  const requests = [params];
  if (params.reasoning) requests.push({ ...params, reasoning: undefined });
  if (params.tools?.length)
    requests.push({
      ...params,
      reasoning: undefined,
      tools: undefined,
      toolChoice: undefined,
    });
  let failure: unknown;
  for (const request of requests) {
    try {
      return await send(request);
    } catch (error) {
      if (
        !APICallError.isInstance(error) ||
        !NOT_UNDERSTOOD.includes(error.statusCode)
      )
        throw error;
      failure ??= error;
    }
  }
  throw failure;
}

/**
 * Any model can be chosen in Settings, and not every one can be told how much
 * to think, or use tools. One that refuses gets the question again without
 * these: an answer that can't open the contact form is better than none.
 */
export const withoutExtras: LanguageModelMiddleware = {
  specificationVersion: "v4",
  wrapStream: ({ params, model }) =>
    attempt(params, (request) => model.doStream(request)),
  wrapGenerate: ({ params, model }) =>
    attempt(params, (request) => model.doGenerate(request)),
};
