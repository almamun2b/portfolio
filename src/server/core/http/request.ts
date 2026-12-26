import "server-only";
import { AppError } from "@/server/core/errors/app-error";

// Checks on a request before anything reads it.

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Enough for a post of 200,000 letters, in a script that takes three bytes each and with JSON's escapes. */
const MAX_BODY = 2 * 1024 * 1024;

const hostOf = (origin: string) =>
  URL.canParse(origin) ? new URL(origin).host : null;

/** Cookie-authenticated writes must come from this site (CSRF defence in depth). */
export function assertSameOrigin(req: Request): void {
  if (SAFE_METHODS.has(req.method)) return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  // "null" (a sandboxed frame) and anything unreadable count as foreign.
  const foreign = origin !== null && hostOf(origin) !== host;
  if (foreign || req.headers.get("sec-fetch-site") === "cross-site")
    throw AppError.forbidden("Cross-site request blocked.");
}

/** The JSON of a write, never holding more than `limit` bytes of it. */
export async function readBody(
  req: Request,
  limit = MAX_BODY,
): Promise<unknown> {
  if (SAFE_METHODS.has(req.method)) return undefined;
  if (Number(req.headers.get("content-length")) > limit)
    throw AppError.tooLarge();
  // The header can be missing or wrong, so what arrives is counted as well.
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req.body ?? []) {
    size += chunk.byteLength;
    if (size > limit) throw AppError.tooLarge();
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw AppError.badRequest("The request body must be valid JSON.");
  }
}
