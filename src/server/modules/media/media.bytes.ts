import "server-only";
import type { FileBody } from "@/server/core/storage/types";

/**
 * The first bytes of a file, without waiting for the rest of it.
 *
 * The cancel is not awaited on purpose. Next splits the body of every `fetch`
 * in two, and cancelling one half only finishes once the other half is done as
 * well, which nobody may ever read: an upload to a cloud store then hung for
 * good on any file bigger than its first piece.
 */
export async function firstBytes(
  body: FileBody,
  length: number,
): Promise<Uint8Array> {
  const reader = body.getReader();
  const start = new Uint8Array(length);
  let filled = 0;
  while (filled < length) {
    const { done, value } = await reader.read();
    if (done) break;
    const part = value.subarray(0, length - filled);
    start.set(part, filled);
    filled += part.length;
  }
  void reader.cancel().catch(() => undefined);
  return start.subarray(0, filled);
}
