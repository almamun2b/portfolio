import "server-only";
import { env } from "@/env";
import { blobStorage } from "./blob";
import { localStorage } from "./local";
import type { MediaStorage } from "./types";

export type { MediaStorage } from "./types";

/** First part of every pathname: "production", "preview", "development", or "local" off Vercel. */
export const mediaEnvironment = env.VERCEL_ENV ?? "local";

/** The local folder, or null where it must not be used: Vercel's disk is thrown away. */
export const localMediaDir =
  env.BLOB_READ_WRITE_TOKEN || env.VERCEL_ENV
    ? null
    : (env.MEDIA_LOCAL_DIR ?? null);

/** Null when no storage is set up; the media page then explains how. */
export function getStorage(): MediaStorage | null {
  if (env.BLOB_READ_WRITE_TOKEN) return blobStorage(env.BLOB_READ_WRITE_TOKEN);
  return localMediaDir ? localStorage(localMediaDir) : null;
}
