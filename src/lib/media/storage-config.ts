import type { env as Env } from "@/env";

// Where uploads can be kept, worked out from the environment. Pure, so
// next.config.ts, the server and the tests all get the same answer.

export const MEDIA_DRIVERS = ["disk", "vercel-blob", "cloudinary"] as const;
export type MediaDriver = (typeof MEDIA_DRIVERS)[number];

export const DRIVER_LABELS: Record<MediaDriver, string> = {
  disk: "This server's disk",
  "vercel-blob": "Vercel Blob",
  cloudinary: "Cloudinary",
};

/** Where the browser sends files besides this site, for the CSP. */
export const UPLOAD_ORIGINS = [
  "https://vercel.com",
  "https://api.cloudinary.com",
];

type StorageEnv = Pick<
  typeof Env,
  | "MEDIA_DRIVER"
  | "MEDIA_PREFIX"
  | "BLOB_STORE_ID"
  | "BLOB_READ_WRITE_TOKEN"
  | "CLOUDINARY_URL"
  | "VERCEL_ENV"
  | "NODE_ENV"
>;

/** Used until an admin chooses one in Settings. */
export const defaultDriver = (env: StorageEnv): MediaDriver =>
  env.MEDIA_DRIVER ?? (env.VERCEL_ENV ? "vercel-blob" : "disk");

/** What is missing before a driver can work, in words; null when it is ready. */
export function storageProblem(
  driver: MediaDriver,
  env: StorageEnv,
): string | null {
  if (driver === "disk")
    return env.VERCEL_ENV
      ? "Vercel's disk is temporary, so files can't be kept on it. Set MEDIA_DRIVER to vercel-blob or cloudinary."
      : null;
  if (driver === "cloudinary")
    return env.CLOUDINARY_URL ? null : "CLOUDINARY_URL is not set.";
  if (env.BLOB_READ_WRITE_TOKEN) return null;
  // The store's id is enough on Vercel alone, which signs in by itself (OIDC).
  if (env.VERCEL_ENV)
    return env.BLOB_STORE_ID
      ? null
      : "No Blob store is connected to this project (BLOB_STORE_ID is not set).";
  return "BLOB_READ_WRITE_TOKEN is not set.";
}

/**
 * First part of every key, so that sites sharing one store never touch each
 * other's files. A folder on disk belongs to one site and needs none.
 */
export const storagePrefix = (driver: MediaDriver, env: StorageEnv): string =>
  env.MEDIA_PREFIX ??
  (driver === "disk" ? "" : (env.VERCEL_ENV ?? env.NODE_ENV));
