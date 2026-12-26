import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/core/db";
import { resizeMedia } from "@/server/core/rich-text";
import type { Tx } from "@/server/core/transaction";

// Rows of MediaAddress, and the content that names an address.

/**
 * Takes an address in one step: when two ask at the same moment, one gets it.
 * It is free if nobody has it, or if it was given up before `longAgo`;
 * `ownerId` may also go back to one of its own that never showed another file.
 */
export async function claim(
  path: string,
  longAgo: Date,
  ownerId?: string,
): Promise<boolean> {
  const free: Prisma.MediaAddressWhereInput[] = [
    { mediaId: null, updatedAt: { lt: longAgo } },
    ...(ownerId
      ? [
          { mediaId: ownerId, replaced: false },
          { mediaId: ownerId, updatedAt: { lt: longAgo } },
        ]
      : []),
  ];
  const [, { count }] = await db.$transaction([
    db.mediaAddress.deleteMany({ where: { path, OR: free } }),
    db.mediaAddress.createMany({ data: [{ path }], skipDuplicates: true }),
  ]);
  return count === 1;
}

export const findStartingWith = (path: string) =>
  db.mediaAddress.findMany({
    where: { path: { startsWith: path } },
    select: { path: true, mediaId: true, replaced: true, updatedAt: true },
  });

/** Where the files that have or had these addresses are now. */
export async function findCurrent(
  paths: string[],
): Promise<Map<string, string>> {
  const rows = await db.mediaAddress.findMany({
    where: { path: { in: paths }, mediaId: { not: null } },
    select: { path: true, media: { select: { url: true } } },
  });
  return new Map(
    rows.flatMap(({ path, media }) => (media ? [[path, media.url]] : [])),
  );
}

export const assign = (path: string, mediaId: string, client: Tx = db) =>
  client.mediaAddress.update({
    where: { path },
    data: { mediaId },
    select: { path: true },
  });

/** Gives up an address that no file got. */
export const release = (path: string) =>
  db.mediaAddress.deleteMany({ where: { path, mediaId: null } });

/** The file showed another picture at these addresses. */
export const markReplaced = (mediaId: string, tx: Tx) =>
  tx.mediaAddress.updateMany({ where: { mediaId }, data: { replaced: true } });

/** The file is gone; its names are free again after a while, counted from now. */
export const orphan = (mediaId: string, tx: Tx) =>
  tx.mediaAddress.updateMany({ where: { mediaId }, data: { mediaId: null } });

/** Shows the file at `to` wherever it was shown at `from`, without counting as an edit of what shows it. */
export async function updateReferences(
  from: string,
  to: string,
  /** The new file's size on screen, when it is another picture. */
  size: { width: number; height: number } | null | undefined,
  tx: Tx,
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
