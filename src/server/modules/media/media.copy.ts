import "server-only";
import type { MediaStorage } from "@/server/core/storage";

export interface StoredFile {
  pathname: string;
  mimeType: string;
  size: number;
}

/**
 * Copies one file to another store or folder, and makes sure all of it arrived.
 * The original stays. A key ends in random characters and its file never changes, so one that is there already in full is the same file.
 */
export async function copyFile(
  from: MediaStorage,
  to: MediaStorage,
  { pathname, mimeType, size }: StoredFile,
  toKey: string,
): Promise<"copied" | "present"> {
  if ((await to.stat(toKey)) === size) return "present";
  const body = await from.read(pathname);
  if (!body) throw new Error("the file is missing from its store");
  await to.write(toKey, body, mimeType);
  const arrived = await to.stat(toKey);
  if (arrived !== size)
    throw new Error(`${String(arrived)} of ${String(size)} bytes arrived`);
  return "copied";
}
