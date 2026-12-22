import "server-only";
import { env } from "@/env";
import type { MediaVisibility } from "@/lib/media/rules";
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

/** A Blob store is either public or private as a whole, so there are two. */
export const storeToken = (visibility: MediaVisibility) =>
  visibility === "PRIVATE"
    ? env.BLOB_PRIVATE_READ_WRITE_TOKEN
    : env.BLOB_READ_WRITE_TOKEN;

/** Null when no storage is set up; the media page then explains how. */
export function getStorage(
  visibility: MediaVisibility = "PUBLIC",
): MediaStorage | null {
  const token = storeToken(visibility);
  if (token)
    return blobStorage(token, visibility === "PRIVATE" ? "private" : "public");
  return localMediaDir ? localStorage(localMediaDir) : null;
}
