import {
  mediaRule,
  type MediaExtension,
  type MediaRule,
  type MediaVisibility,
} from "./rules";

// Keys in the store: `[<prefix>/]<public|private>/<year>/<month>/<name>-<random>.<ext>`.
// A file is sent to the same key under `tmp/` first, and moves out of there
// once the server has checked it. The prefix (`production`, `preview`, …) keeps
// sites that share a store apart; the folder on disk has none.

const KEY =
  /^(?:(?!(?:tmp|public|private)\/)([a-z][a-z0-9-]*)\/)?(tmp\/)?((public|private)\/\d{4}\/\d{2}\/[a-z0-9-]{1,90}\.([a-z0-9]{2,5}))$/;

/** Every stored file is opened here, whichever store it is in. */
export const MEDIA_ROUTE = "/media";
export const mediaUrl = (key: string) => `${MEDIA_ROUTE}/${key}`;

/** "My photo (1).JPG" -> "my-photo-1". */
function slugOf(name: string): string {
  const slug = name
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || "file";
}

const join = (...parts: string[]) => parts.filter(Boolean).join("/");

/** Where a new file is sent. `parseKey(...).finalKey` is where it ends up. */
export function buildTempKey({
  prefix,
  visibility,
  name,
  extension,
  random,
  now,
}: {
  prefix: string;
  visibility: MediaVisibility;
  name: string;
  extension: MediaExtension;
  random: string;
  now: Date;
}): string {
  return join(
    prefix,
    "tmp",
    visibility === "PRIVATE" ? "private" : "public",
    String(now.getUTCFullYear()),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    `${slugOf(name)}-${random}.${extension}`,
  );
}

export interface MediaKey {
  prefix: string;
  /** Still under `tmp/`: not checked yet, so nobody may open it. */
  temporary: boolean;
  /** The key without `tmp/`. */
  finalKey: string;
  visibility: MediaVisibility;
  rule: MediaRule;
}

/** What a key says about its file; null for anything that isn't one of our keys, `..` included. */
export function parseKey(key: string): MediaKey | null {
  const match = KEY.exec(key);
  const rule = match && mediaRule(key);
  if (!rule) return null;
  const [, prefix = "", temporary, path = "", folder] = match;
  return {
    prefix,
    temporary: Boolean(temporary),
    finalKey: join(prefix, path),
    visibility: folder === "private" ? "PRIVATE" : "PUBLIC",
    rule,
  };
}

/**
 * Whether a site that writes under `ownPrefix` may delete a file. A site
 * without a prefix has its folder to itself. Keys without one in a shared store
 * were copied there from such a folder; only a preview must leave them alone.
 */
export const ownsKey = (key: MediaKey, ownPrefix: string): boolean =>
  ownPrefix === "" ||
  key.prefix === ownPrefix ||
  (key.prefix === "" && ownPrefix !== "preview");

/** Whether a web address (or a path of this site) is one of our private files. */
export function isPrivateMediaUrl(url: string): boolean {
  if (!URL.canParse(url, "https://this.site")) return false;
  const { pathname } = new URL(url, "https://this.site");
  return (
    pathname.startsWith(`${MEDIA_ROUTE}/`) &&
    parseKey(pathname.slice(MEDIA_ROUTE.length + 1))?.visibility === "PRIVATE"
  );
}
