import "server-only";
import { APICallError, RetryError } from "ai";
import { z } from "zod";
import { PROVIDER_INFO, type ProviderName } from "@/lib/assistant/models";

/** Some companies repeat a part of the key in their message. */
const KEY_LIKE = /\b(?:sk|gsk|pk|AIza|AQ)[-_.]?[\w*.-]{6,}/g;

/** What a company sends in the middle of a stream is a plain object. */
const sentSchema = z.object({
  code: z.coerce.number().optional().catch(undefined),
  message: z.string().optional().catch(undefined),
});

function read(error: unknown): { status?: number; message: string } {
  if (RetryError.isInstance(error)) return read(error.lastError);
  if (APICallError.isInstance(error))
    return { status: error.statusCode, message: error.message };
  if (error instanceof Error) return { message: error.message };
  const sent = sentSchema.safeParse(error);
  return sent.success
    ? { status: sent.data.code, message: sent.data.message ?? "" }
    : { message: String(error) };
}

export const messageOf = (error: unknown): string =>
  read(error).message.replace(KEY_LIKE, "[key]").slice(0, 300);

/** Why a company didn't answer, in words the owner can act on. */
export function problemOf(error: unknown, provider: ProviderName): string {
  const { label } = PROVIDER_INFO[provider];
  const { status = 0, message } = read(error);
  if (
    /insufficient.quota|credit|billing|payment/i.test(message) ||
    status === 402
  )
    return `${label}: the account has no credit for this model. Add some there, or choose a free model.`;
  if (status === 401 || status === 403 || /api.?key/i.test(message))
    return `${label} doesn't accept the key. Copy it there again and save it here.`;
  if (status === 404)
    return `${label} doesn't know this model, or your account may not use it.`;
  if (status === 429)
    return `${label}: the free quota or the limit of this model is used up for now. Try again later, or choose another.`;
  if (status >= 500)
    return `${label} has a problem right now. Try again later.`;
  const said = messageOf(error);
  return said
    ? `${label} didn't answer: ${said}`
    : `${label} didn't answer. Try again later.`;
}
