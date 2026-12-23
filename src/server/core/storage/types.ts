/** How the browser sends one file: a plain PUT, or a form when there are `fields`. */
export interface UploadRequest {
  url: string;
  method: "PUT" | "POST";
  fields?: Record<string, string>;
}

export interface UploadLimits {
  mimeType: string;
  /** The exact size that was announced. */
  size: number;
}

export type FileBody = ReadableStream<Uint8Array>;

/**
 * What the media module needs from a place that keeps files. Every store is
 * closed to the outside: visitors only ever reach a file through /media/….
 * Callers check a key first (parseKey), so it can't point anywhere else.
 */
export interface MediaStorage {
  /** Lets the browser send one file straight to the store. */
  uploadRequest: (key: string, limits: UploadLimits) => Promise<UploadRequest>;
  /** Size in bytes, or null when there is no such file. */
  stat: (key: string) => Promise<number | null>;
  /** Null when there is no such file. */
  read: (key: string) => Promise<FileBody | null>;
  /** Refuses to replace a file. */
  move: (from: string, to: string) => Promise<void>;
  /** Succeeds when the file is gone already. */
  remove: (key: string) => Promise<void>;
  /** Stores a file from the server, for `pnpm media:copy`. */
  write: (key: string, body: FileBody, mimeType: string) => Promise<void>;
  /** A link that works for a few minutes, so big files go past this server. */
  temporaryUrl?: (key: string) => Promise<string>;
  /** Part of a file, both ends included. Stores without links need it to skip through a video. */
  readRange?: (key: string, from: number, to: number) => FileBody;
  /** Deletes uploads that were never finished. Stores that do it themselves leave it out. */
  sweepTemporary?: (prefix: string, olderThan: Date) => Promise<void>;
}

export const LINK_LIFETIME_MS = 10 * 60 * 1000;
/** Long enough to send 100 MB on a slow connection. */
export const UPLOAD_LIFETIME_MS = 60 * 60 * 1000;
