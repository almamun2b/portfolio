import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { AppError } from "@/server/core/errors/app-error";
import type { FileBody, MediaStorage } from "./types";

// Files in a folder of this computer: development, CI, and a server of your own.

/**
 * The project folder. `pnpm start` runs inside .next/standalone, which every
 * build replaces: a relative folder must not end up in there.
 */
const projectRoot = () =>
  process.cwd().replace(/[\\/]\.next[\\/]standalone[\\/]?$/, "");

const isMissing = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

/** Null instead of an error when the file or folder isn't there. */
async function orNull<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

/** Saves a stream, refusing more than `maxSize` bytes. A half-sent file never gets the real name. */
async function save(file: string, body: FileBody, maxSize: number) {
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

export interface DiskStorage extends MediaStorage {
  /** Takes the browser's upload, which no other store sends through this server. */
  receive: (key: string, body: FileBody, maxSize: number) => Promise<void>;
}

export function diskStorage(folder: string): DiskStorage {
  const root = path.resolve(/*turbopackIgnore: true*/ projectRoot(), folder);
  const fileOf = (key: string) =>
    path.join(/*turbopackIgnore: true*/ root, key);
  const open = (key: string, range?: { start: number; end: number }) =>
    Readable.toWeb(createReadStream(fileOf(key), range)) as FileBody;
  const sizeOf = async (key: string) =>
    (await orNull(stat(fileOf(key))))?.size ?? null;

  return {
    uploadRequest: (key) =>
      Promise.resolve({ method: "PUT", url: `/api/media/upload/${key}` }),
    receive: (key, body, maxSize) => save(fileOf(key), body, maxSize),
    stat: sizeOf,
    read: async (key) => ((await sizeOf(key)) === null ? null : open(key)),
    readRange: (key, start, end) => open(key, { start, end }),
    move: async (from, to) => {
      if ((await sizeOf(to)) !== null)
        throw new Error(`There is a file at ${to} already.`);
      await mkdir(path.dirname(fileOf(to)), { recursive: true });
      await rename(fileOf(from), fileOf(to));
    },
    remove: (key) => rm(fileOf(key), { force: true }),
    write: (key, body) => save(fileOf(key), body, Infinity),
    sweepTemporary: async (prefix, olderThan) => {
      const folder = path.join(/*turbopackIgnore: true*/ root, prefix, "tmp");
      const entries = await orNull(
        readdir(folder, { recursive: true, withFileTypes: true }),
      );
      for (const entry of entries ?? []) {
        if (!entry.isFile()) continue;
        const file = path.join(
          /*turbopackIgnore: true*/ entry.parentPath,
          entry.name,
        );
        const info = await orNull(stat(file));
        if (info && info.mtime < olderThan) await rm(file, { force: true });
      }
    },
  };
}
