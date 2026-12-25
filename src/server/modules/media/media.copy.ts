import "server-only";
import { createHash } from "node:crypto";
import type { MediaStorage } from "@/server/core/storage";

export interface StoredFile {
  pathname: string;
  mimeType: string;
  size: number;
}

/** The store has something else under the name, for example from another site that shares it. */
export class NameTakenError extends Error {
  constructor() {
    super("another file has this name there; rename this one and sync again");
    this.name = "NameTakenError";
  }
}

async function hashOf(storage: MediaStorage, key: string) {
  const body = await storage.read(key);
  if (!body) throw new Error("the file is missing from its store");
  const hash = createHash("sha256");
  const reader = body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return hash.digest("hex");
    hash.update(value);
  }
}

/**
 * Copies one file to another store or folder, and makes sure all of it arrived.
 * The original stays. A file that is there already is never written over: it is
 * the same one from an earlier try, or it is somebody else's.
 */
export async function copyFile(
  from: MediaStorage,
  to: MediaStorage,
  { pathname, mimeType, size }: StoredFile,
  toKey: string,
): Promise<"copied" | "present"> {
  const there = await to.stat(toKey);
  if (there !== null) {
    const same =
      there === size &&
      (await hashOf(to, toKey)) === (await hashOf(from, pathname));
    if (!same) throw new NameTakenError();
    return "present";
  }
  const body = await from.read(pathname);
  if (!body) throw new Error("the file is missing from its store");
  await to.write(toKey, body, mimeType);
  const arrived = await to.stat(toKey);
  if (arrived !== size) {
    // Or the next try would take half a file for somebody else's.
    await to.remove(toKey);
    throw new Error(`${String(arrived)} of ${String(size)} bytes arrived`);
  }
  return "copied";
}
