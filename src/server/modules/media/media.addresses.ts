import "server-only";
import { freeName, mediaUrl, partsOf } from "@/lib/media/pathname";
import type { MediaExtension } from "@/lib/media/rules";
import type { MediaStorage } from "@/server/core/storage";
import * as repo from "./media-address.repository";

// The addresses of files. Every one that is or was in use has a row, and the
// row's key is the address itself: two uploads at the same moment can't both
// get "designer.png". An address a file had before leads to where it is now.

/**
 * How long a name stays out of use after its file was deleted or replaced.
 * Browsers and the CDN keep a file for a day (media.controller.ts), and would
 * show the old one under the same address.
 */
export const RESERVED_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const longAgo = () => new Date(Date.now() - RESERVED_DAYS * DAY_MS);

export interface Address {
  /** The key in the store: `[<prefix>/]<path>.<extension>`. */
  pathname: string;
  path: string;
  url: string;
  fileName: string;
  /** Gives the name back when the file could not be stored after all. */
  release: () => Promise<void>;
}

/**
 * Reserves the first free name in a folder: "designer", else "designer-1" and
 * so on. `ownerId`: a file that is renamed may go back to a name it had, unless
 * another picture was shown there. Null when the free name is the one it has
 * now (`current`).
 */
export async function reserveAddress({
  folder,
  name,
  extension,
  prefix,
  storage,
  ownerId,
  current,
}: {
  folder: string;
  name: string;
  extension: MediaExtension;
  prefix: string;
  storage: MediaStorage;
  ownerId?: string;
  current?: string;
}): Promise<Address | null> {
  const root = name.replace(/-\d{1,3}$/, "");
  const rows = await repo.findStartingWith(`${folder}/${root}`);
  const known = new Set(rows.map(({ path }) => partsOf(path).name));
  const old = longAgo();
  const taken = new Set(
    rows
      .filter(({ mediaId, replaced, updatedAt }) => {
        const mine = mediaId !== null && mediaId === ownerId;
        if (mine && !replaced) return false;
        return !((mine || mediaId === null) && updatedAt < old);
      })
      .map(({ path }) => partsOf(path).name),
  );
  for (;;) {
    const free = freeName(name, taken, known);
    if (free === current) return null;
    const path = `${folder}/${free}`;
    const fileName = `${free}.${extension}`;
    const pathname = `${prefix ? `${prefix}/` : ""}${folder}/${fileName}`;
    if (await repo.claim(path, old, ownerId)) {
      const wasOwn = rows.some(
        (row) => row.path === path && row.mediaId !== null,
      );
      const release = async () => {
        if (wasOwn && ownerId) await repo.assign(path, ownerId);
        else await repo.release(path);
      };
      // Another site may share the store and have a file of that name in it.
      if ((await storage.stat(pathname)) === null)
        return {
          pathname,
          path,
          url: mediaUrl(`${folder}/${fileName}`),
          fileName,
          release,
        };
      await release();
    }
    taken.add(free);
  }
}

/** The file that had this address before, as its address now; null when there is none. */
export async function movedTo(url: string): Promise<string | null> {
  const { path } = partsOf(url);
  const now = (await repo.findCurrent([path])).get(path);
  return now && now !== url ? now : null;
}

const ADDRESS =
  /\/media\/(?:public|private)\/\d{4}\/\d{2}\/[a-z0-9-]+\.[a-z0-9]{2,5}/g;

/**
 * Old addresses in a text, changed to the present ones. A form that was open
 * while a file was renamed still sends the old address.
 */
export async function withCurrentAddresses(text: string): Promise<string> {
  const paths = new Set(
    (text.match(ADDRESS) ?? []).map((url) => partsOf(url).path),
  );
  if (!paths.size) return text;
  const now = await repo.findCurrent([...paths]);
  return text.replace(ADDRESS, (url) => now.get(partsOf(url).path) ?? url);
}
