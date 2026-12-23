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

/** Folder of a store that everything goes under, if any; a disk folder needs none. */
export const storagePrefix = (
  driver: MediaDriver,
  env: { MEDIA_PREFIX: string },
): string => (driver === "disk" ? "" : env.MEDIA_PREFIX);

/** Which of the sites that may share one store this is. */
export const siteEnvironment = (
  env: Pick<StorageEnv, "VERCEL_ENV" | "NODE_ENV">,
): string => env.VERCEL_ENV ?? env.NODE_ENV;

/**
 * Whether this site may delete a stored file. A preview often runs on a copy of
 * the live database, so its rows name live files; it must leave those alone. A
 * folder on disk is one site's own, and a file that came from one belongs to
 * any site but a preview.
 */
export const ownsFile = (
  file: { driver: MediaDriver; environment: string | null },
  here: string,
): boolean =>
  file.driver === "disk" ||
  file.environment === here ||
  (file.environment === null && here !== "preview");
