import "server-only";
import { env } from "@/env";
import {
  defaultDriver,
  siteEnvironment,
  storagePrefix,
  storageProblem,
  type MediaDriver,
} from "@/lib/media/storage-config";
import type { MediaStorage } from "./types";

export type { MediaStorage, UploadRequest } from "./types";

/** The store from the environment, used until an admin chooses one. */
export const environmentDriver = defaultDriver(env);
/** This project's folder in a store. */
export const prefixOf = (driver: MediaDriver) => storagePrefix(driver, env);
/** This site, among those that may share a store. */
export const here = siteEnvironment(env);
/** What still has to be set up, in words; null when files can be stored. */
export const problemOf = (driver: MediaDriver) => storageProblem(driver, env);

export const openDisk = async () =>
  (await import("./disk")).diskStorage(env.MEDIA_LOCAL_DIR);

/** Opens one store, and loads only the code (and package) that it needs. */
export async function openStorage(driver: MediaDriver): Promise<MediaStorage> {
  const problem = problemOf(driver);
  if (problem) throw new Error(problem);
  if (driver === "vercel-blob")
    return (await import("./vercel-blob")).vercelBlobStorage(
      env.BLOB_READ_WRITE_TOKEN,
    );
  if (driver === "cloudinary")
    return (await import("./cloudinary")).cloudinaryStorage(
      env.CLOUDINARY_URL ?? "",
    );
  return openDisk();
}
