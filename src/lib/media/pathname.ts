import {
  mediaRule,
  type MediaExtension,
  type MediaRule,
  type MediaVisibility,
} from "./rules";

// Keys in the store:
// `[<folder>/]<public|private>/<year>/<month>/<name>.<ext>`. The folder is the
// project's (MEDIA_PREFIX, if set), as a cloud store may serve several. The
// name is the file's own ("designer.png"); another file with that name gets
// the next number ("designer-1.png"), as in WordPress.
//
// A file is sent to `tmp/` (after the folder) first, under a name nobody else
// has, and gets its own name once the server has checked it.
//
// The address of a file is /media/ and its key without the folder.

const KEY =
  /^(?:(?!(?:tmp|public|private)\/)([a-z][a-z0-9-]*)\/)?(tmp\/)?((public|private)\/\d{4}\/\d{2}\/[a-z0-9-]{1,90}\.([a-z0-9]{2,5}))$/;

/** Every stored file is opened here, whichever store it is in. */
export const MEDIA_ROUTE = "/media";
export const mediaUrl = (path: string) => `${MEDIA_ROUTE}/${path}`;

/** "My photo (1).JPG" -> "my-photo-1"; null when no letter or digit of an address is in it. */
export function fileNameOf(name: string): string | null {
  const slug = (mediaRule(name) ? name.replace(/\.[^.]+$/, "") : name)
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || null;
}

/** The name itself, or with the first number that is free: "a", "a-1", "a-2"; "a-1" goes on to "a-2" as well. */
export function freeName(
  name: string,
  taken: ReadonlySet<string>,
  /** Every name that is or was in use, which tells that "a-1" is another "a". */
  known: ReadonlySet<string> = taken,
): string {
  if (!taken.has(name)) return name;
  const root = /^(.+)-\d{1,3}$/.exec(name)?.[1];
  const base = root !== undefined && known.has(root) ? root : name;
  let number = 1;
  while (taken.has(`${base}-${String(number)}`)) number += 1;
  return `${base}-${String(number)}`;
}

/** An address in parts: "/media/public/2026/12/a.png" is `a` in `public/2026/12`. */
export function partsOf(url: string) {
  const path = url.replace(`${MEDIA_ROUTE}/`, "").replace(/\.[^./]+$/, "");
  const slash = path.lastIndexOf("/");
  return { path, folder: path.slice(0, slash), name: path.slice(slash + 1) };
}

const join = (...parts: string[]) => parts.filter(Boolean).join("/");

/** Where a new file is sent. Its name there is only for the time being. */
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
    `${fileNameOf(name) ?? "file"}-${random}.${extension}`,
  );
}

export interface MediaKey {
  prefix: string;
  /** Still under `tmp/`: not checked yet, so nobody may open it. */
  temporary: boolean;
  /** The key without `tmp/`. A new file gets its own name instead of the last part. */
  finalKey: string;
  /** The final key without the folder: the same in every store. */
  path: string;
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
    path,
    visibility: folder === "private" ? "PRIVATE" : "PUBLIC",
    rule,
  };
}

/** The same file's key under another folder. */
export function keyUnder(prefix: string, key: string): string {
  const media = parseKey(key);
  if (!media) throw new Error("Not a media key.");
  return join(prefix, media.path);
}

/** Whether a web address (or a path of this site) is one of our private files. */
export function isPrivateMediaUrl(url: string): boolean {
  if (!URL.canParse(url, "https://this.site")) return false;
  const { pathname } = new URL(url, "https://this.site");
  return (
    pathname.startsWith(`${MEDIA_ROUTE}/`) &&
    parseKey(pathname.slice(MEDIA_ROUTE.length + 1))?.visibility === "PRIVATE"
  );
}
