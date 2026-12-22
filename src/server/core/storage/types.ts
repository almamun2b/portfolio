/** Files this site serves itself: private ones, and all of them off Vercel. */
export const MEDIA_FILES_ROUTE = "/api/media/files";
export const mediaFileUrl = (pathname: string) =>
  `${MEDIA_FILES_ROUTE}/${pathname}`;

export interface StoredFile {
  url: string;
  size: number;
}

/** What the media module needs from a place that keeps files. */
export interface MediaStorage {
  driver: "blob" | "local";
  /** Null when there is no such file. */
  stat: (pathname: string) => Promise<StoredFile | null>;
  /** The first `length` bytes. */
  readStart: (pathname: string, length: number) => Promise<Uint8Array>;
  /** Succeeds when the file is gone already. */
  remove: (pathname: string) => Promise<void>;
  /** A link to a private file that works for a few minutes. Blob only. */
  signedUrl?: (pathname: string) => Promise<string>;
}
