import "server-only";
import { BlobNotFoundError, del, head } from "@vercel/blob";
import type { MediaStorage } from "./types";

/** Vercel Blob (public store). Files arrive straight from the browser, see media.upload.ts. */
export function blobStorage(token: string): MediaStorage {
  const find = async (pathname: string) => {
    try {
      return await head(pathname, { token });
    } catch (error) {
      if (error instanceof BlobNotFoundError) return null;
      throw error;
    }
  };
  return {
    driver: "blob",
    stat: async (pathname) => {
      const blob = await find(pathname);
      return blob ? { url: blob.url, size: blob.size } : null;
    },
    readStart: async (pathname, length) => {
      const blob = await find(pathname);
      if (!blob) return new Uint8Array();
      const response = await fetch(blob.url, {
        headers: { Range: `bytes=0-${String(length - 1)}` },
        cache: "no-store",
      });
      if (!response.ok || !response.body)
        throw new Error(`Blob read failed: ${String(response.status)}`);
      // The range may be ignored, so stop reading instead of trusting it.
      const reader = response.body.getReader();
      const start = new Uint8Array(length);
      let filled = 0;
      while (filled < length) {
        const { done, value } = await reader.read();
        if (done) break;
        const part = value.subarray(0, length - filled);
        start.set(part, filled);
        filled += part.length;
      }
      await reader.cancel();
      return start.subarray(0, filled);
    },
    remove: async (pathname) => {
      await del(pathname, { token });
    },
  };
}
