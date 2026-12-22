import "server-only";
import {
  BlobNotFoundError,
  del,
  get,
  head,
  issueSignedToken,
  presignUrl,
} from "@vercel/blob";
import { mediaFileUrl, type MediaStorage } from "./types";

const SIGNED_URL_MS = 10 * 60 * 1000;

/** Reads no more than it must: the rest of the file is never downloaded. */
async function firstBytes(
  stream: ReadableStream<Uint8Array>,
  length: number,
): Promise<Uint8Array> {
  const reader = stream.getReader();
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
}

/** A Vercel Blob store. Files arrive straight from the browser, see media.upload.ts. */
export function blobStorage(
  token: string,
  access: "public" | "private",
): MediaStorage {
  return {
    driver: "blob",
    stat: async (pathname) => {
      try {
        const { url, size } = await head(pathname, { token });
        // A private blob's own address refuses everyone, so ours stands in.
        return {
          url: access === "private" ? mediaFileUrl(pathname) : url,
          size,
        };
      } catch (error) {
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      }
    },
    readStart: async (pathname, length) => {
      const file = await get(pathname, { access, token, useCache: false });
      return file?.stream ? firstBytes(file.stream, length) : new Uint8Array();
    },
    remove: async (pathname) => {
      await del(pathname, { token });
    },
    ...(access === "private"
      ? {
          signedUrl: async (pathname) => {
            const validUntil = Date.now() + SIGNED_URL_MS;
            const signed = await issueSignedToken({
              token,
              pathname,
              operations: ["get"],
              validUntil,
            });
            const { presignedUrl } = await presignUrl(signed, {
              operation: "get",
              access,
              pathname,
              validUntil,
            });
            return presignedUrl;
          },
        }
      : {}),
  };
}
