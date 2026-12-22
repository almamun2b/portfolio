import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { AppError } from "@/server/core/errors/app-error";
import type { MediaStorage } from "./types";

// Files in a folder on this computer, for development and CI only: Vercel has
// no lasting disk. Callers check the pathname first (ownPathnameRule), so it
// can't point outside the folder.

export const LOCAL_MEDIA_ROUTE = "/api/media/local";

const fileIn = (dir: string, pathname: string) =>
  path.join(/*turbopackIgnore: true*/ path.resolve(dir), pathname);

const missing = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

async function sizeOf(file: string): Promise<number | null> {
  try {
    return (await stat(file)).size;
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
}

export function localStorage(dir: string): MediaStorage {
  return {
    driver: "local",
    stat: async (pathname) => {
      const size = await sizeOf(fileIn(dir, pathname));
      return size === null
        ? null
        : { url: `${LOCAL_MEDIA_ROUTE}/${pathname}`, size };
    },
    readStart: async (pathname, length) => {
      const file = await open(fileIn(dir, pathname));
      try {
        const { buffer, bytesRead } = await file.read(
          new Uint8Array(length),
          0,
          length,
          0,
        );
        return buffer.subarray(0, bytesRead);
      } finally {
        await file.close();
      }
    },
    remove: (pathname) => rm(fileIn(dir, pathname), { force: true }),
  };
}

/** Saves a request body, refusing more than `maxSize` bytes. A half-sent file never gets the real name. */
export async function writeLocalFile(
  dir: string,
  pathname: string,
  body: ReadableStream<Uint8Array>,
  maxSize: number,
): Promise<void> {
  const file = fileIn(dir, pathname);
  const part = `${file}.part`;
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      if (size > maxSize) done(AppError.badRequest("The file is too large."));
      else done(null, chunk);
    },
  });
  await mkdir(path.dirname(file), { recursive: true });
  try {
    await pipeline(
      Readable.fromWeb(body as NodeReadableStream<Uint8Array>),
      limit,
      createWriteStream(part),
    );
    await rename(part, file);
  } catch (error) {
    await rm(part, { force: true });
    throw error;
  }
}

/** A stored file as a response, with byte ranges so videos can be skipped through. */
export async function localFileResponse(
  dir: string,
  pathname: string,
  mimeType: string,
  range: string | null,
): Promise<Response | null> {
  const file = fileIn(dir, pathname);
  const size = await sizeOf(file);
  if (size === null) return null;
  const match = /^bytes=(\d+)-(\d*)$/.exec(range ?? "");
  const from = match ? Number(match[1]) : 0;
  const to = Math.min(match?.[2] ? Number(match[2]) : size - 1, size - 1);
  if (match && from > to)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${String(size)}` },
    });
  return new Response(
    Readable.toWeb(
      createReadStream(file, { start: from, end: to }),
    ) as ReadableStream,
    {
      status: match ? 206 : 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(to - from + 1),
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        ...(match
          ? {
              "Content-Range": `bytes ${String(from)}-${String(to)}/${String(size)}`,
            }
          : {}),
      },
    },
  );
}
