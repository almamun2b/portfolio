import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { freeName, mediaUrl, partsOf } from "@/lib/media/pathname";
import type { MediaExtension } from "@/lib/media/rules";
import { db } from "@/server/core/db";
import { resizeMedia } from "@/server/core/rich-text";
import type { MediaStorage } from "@/server/core/storage";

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

/** Takes the address if nobody has it, or if it was given up long enough ago. */
async function claim(path: string, ownerId?: string) {
  const free: Prisma.MediaAddressWhereInput[] = [
    { mediaId: null, updatedAt: { lt: longAgo() } },
    ...(ownerId
      ? [
          { mediaId: ownerId, replaced: false },
          { mediaId: ownerId, updatedAt: { lt: longAgo() } },
        ]
      : []),
  ];
  const [, { count }] = await db.$transaction([
    db.mediaAddress.deleteMany({ where: { path, OR: free } }),
    db.mediaAddress.createMany({ data: [{ path }], skipDuplicates: true }),
  ]);
  return count === 1;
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
  const rows = await db.mediaAddress.findMany({
    where: { path: { startsWith: `${folder}/${root}` } },
    select: { path: true, mediaId: true, replaced: true, updatedAt: true },
  });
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
    if (await claim(path, ownerId)) {
      const wasOwn = rows.some(
        (row) => row.path === path && row.mediaId !== null,
      );
      const release = async () => {
        if (wasOwn && ownerId)
          await db.mediaAddress.update({
            where: { path },
            data: { mediaId: ownerId },
          });
        else
          await db.mediaAddress.deleteMany({ where: { path, mediaId: null } });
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

/** Shows the file at `to` wherever it was shown at `from`, without counting as an edit of what shows it. */
export async function updateReferences(
  tx: Prisma.TransactionClient,
  from: string,
  to: string,
  /** The new file's size on screen, when it is another picture. */
  size?: { width: number; height: number } | null,
): Promise<void> {
  await tx.$executeRaw`UPDATE "Post" SET "coverUrl" = ${to} WHERE "coverUrl" = ${from}`;
  const posts = await tx.post.findMany({
    where: { body: { contains: from } },
    select: { id: true, body: true },
  });
  for (const { id, body } of posts) {
    const moved = body.replaceAll(from, to);
    const next = size ? resizeMedia(moved, to, size) : moved;
    await tx.$executeRaw`UPDATE "Post" SET "body" = ${next} WHERE "id" = ${id}`;
  }
  // The CV link of the profile. Prisma can't change one key of a JSON column.
  await tx.$executeRaw`
    UPDATE "SiteSetting"
    SET "value" = jsonb_set("value", '{resume,href}', to_jsonb(${to}::text))
    WHERE "key" = 'profile' AND "value" #>> '{resume,href}' = ${from}`;
  const projects = await tx.project.findMany({
    where: { media: { array_contains: [{ src: from }] } },
    select: { id: true, media: true },
  });
  for (const { id, media } of projects) {
    const shots = (media as { src: string }[]).map((shot) =>
      shot.src === from ? { ...shot, src: to, ...(size ?? {}) } : shot,
    );
    await tx.$executeRaw`UPDATE "Project" SET "media" = ${JSON.stringify(shots)}::jsonb WHERE "id" = ${id}`;
  }
}

/** The file that had this address before, as its address now; null when there is none. */
export async function movedTo(url: string): Promise<string | null> {
  const row = await db.mediaAddress.findUnique({
    where: { path: partsOf(url).path },
    select: { media: { select: { url: true } } },
  });
  return row?.media && row.media.url !== url ? row.media.url : null;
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
  const rows = await db.mediaAddress.findMany({
    where: { path: { in: [...paths] }, mediaId: { not: null } },
    select: { path: true, media: { select: { url: true } } },
  });
  const now = new Map(rows.map(({ path, media }) => [path, media?.url]));
  return text.replace(ADDRESS, (url) => now.get(partsOf(url).path) ?? url);
}
