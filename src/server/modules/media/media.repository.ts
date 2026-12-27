import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { MediaUsage } from "@/lib/media/rules";
import type { MediaDriver } from "@/lib/media/storage-config";
import type { MediaListParams } from "@/lib/schemas/media";
import { db } from "@/server/core/db";
import { prefixOf } from "@/server/core/storage";
import type { Tx } from "@/server/core/transaction";
import { QueryBuilder } from "query-builder-prisma";
import { MEDIA_SEARCHABLE_FIELDS } from "./media.constants";
import { mediaSelect } from "./media.model";

/** What a change to a file needs to know about it. */
const targetSelect = {
  id: true,
  name: true,
  fileName: true,
  alt: true,
  url: true,
  pathname: true,
  driver: true,
  environment: true,
  kind: true,
  visibility: true,
} satisfies Prisma.MediaAssetSelect;
export type MediaTarget = Prisma.MediaAssetGetPayload<{
  select: typeof targetSelect;
}>;

/** Files that are in this store but not in this project's folder of it. */
function outsideFolder(driver: MediaDriver) {
  const prefix = prefixOf(driver);
  const folder = prefix && `${prefix}/`;
  return {
    driver,
    NOT: {
      OR: ["public/", "private/"].map((visibility) => ({
        pathname: { startsWith: folder + visibility },
      })),
    },
  } satisfies Prisma.MediaAssetWhereInput;
}

/**
 * The files that something shows, or that nothing shows. The same places as
 * `findUses`, asked for the whole library at once: a new one goes into both.
 */
async function byUsage(usage: MediaUsage) {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT m."id" FROM "MediaAsset" m
    WHERE EXISTS (SELECT 1 FROM "User" u WHERE u."imageId" = m."id")
      OR EXISTS (
        SELECT 1 FROM "Post" p
        WHERE p."coverUrl" = m."url" OR strpos(p."body", m."url") > 0
      )
      OR EXISTS (
        SELECT 1 FROM "Project" p
        WHERE p."media" @> jsonb_build_array(jsonb_build_object('src', m."url"))
      )
      OR EXISTS (
        SELECT 1 FROM "SiteSetting" s
        WHERE s."key" = 'profile' AND s."value" #>> '{resume,href}' = m."url"
      )`;
  const used = rows.map(({ id }) => id);
  return {
    id: usage === "USED" ? { in: used } : { notIn: used },
  } satisfies Prisma.MediaAssetWhereInput;
}

// ---- reads -----------------------------------------------------------------

export async function findPage(params: MediaListParams) {
  const { data, meta } = await new QueryBuilder(db.mediaAsset)
    .search({
      searchText: params.searchTerm,
      fields: [...MEDIA_SEARCHABLE_FIELDS],
    })
    .filter({ kind: params.kind, visibility: params.visibility })
    .where(params.usage ? await byUsage(params.usage) : {})
    .orderBy([{ [params.sortBy]: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(mediaSelect)
    .executeWithMeta();
  return { rows: data, meta };
}

/** With the one who uploaded it. */
export const findById = (id: string) =>
  db.mediaAsset.findUnique({
    where: { id },
    select: {
      ...mediaSelect,
      uploadedBy: { select: { name: true, email: true } },
    },
  });

export const findTarget = (id: string) =>
  db.mediaAsset.findUnique({ where: { id }, select: targetSelect });

export const findTargets = (ids: string[]) =>
  db.mediaAsset.findMany({
    where: { id: { in: ids } },
    select: targetSelect,
    orderBy: { name: "asc" },
  });

/** Where the file at an address is. */
export const findByUrl = (url: string) =>
  db.mediaAsset.findUnique({
    where: { url },
    select: { id: true, size: true, driver: true, pathname: true },
  });

export const findSizes = (urls: string[]) =>
  db.mediaAsset.findMany({
    where: { url: { in: urls } },
    select: { url: true, width: true, height: true },
  });

/** The next files that Sync has to bring to `driver`, from `sources` or from outside its folder. */
export const findToSync = (
  driver: MediaDriver,
  sources: MediaDriver[],
  after: string | null | undefined,
  limit: number,
) =>
  db.mediaAsset.findMany({
    where: {
      OR: [{ driver: { in: sources } }, outsideFolder(driver)],
      ...(after && { id: { gt: after } }),
    },
    select: {
      id: true,
      fileName: true,
      pathname: true,
      mimeType: true,
      size: true,
      driver: true,
      environment: true,
    },
    orderBy: { id: "asc" },
    take: limit,
  });

export async function totals(
  usage?: MediaUsage,
): Promise<{ count: number; size: number }> {
  const { _count, _sum } = await db.mediaAsset.aggregate({
    where: usage && (await byUsage(usage)),
    _count: true,
    _sum: { size: true },
  });
  return { count: _count, size: _sum.size ?? 0 };
}

export async function countByDriver(): Promise<Map<string, number>> {
  const rows = await db.mediaAsset.groupBy({ by: ["driver"], _count: true });
  return new Map(rows.map((row) => [row.driver, row._count]));
}

export const countOutsideFolder = (driver: MediaDriver) =>
  db.mediaAsset.count({ where: outsideFolder(driver) });

/** Everything that shows the file at `url`. */
export async function findUses(url: string) {
  const select = { id: true, title: true, status: true } as const;
  const orderBy = { title: "asc" } as const;
  const [posts, projects, users, cv] = await Promise.all([
    db.post.findMany({
      where: { OR: [{ coverUrl: url }, { body: { contains: url } }] },
      select,
      orderBy,
    }),
    db.project.findMany({
      where: { media: { array_contains: [{ src: url }] } },
      select,
      orderBy,
    }),
    db.user.findMany({
      where: { image: { url } },
      select: { id: true, name: true, email: true },
      orderBy: { email: "asc" },
    }),
    // The profile, when its CV is a file of the library and not one in /public.
    db.siteSetting.count({
      where: {
        key: "profile",
        value: { path: ["resume", "href"], equals: url },
      },
    }),
  ]);
  return { posts, projects, users, isCv: cv > 0 };
}

// ---- writes ----------------------------------------------------------------

export const create = (data: Prisma.MediaAssetUncheckedCreateInput, tx: Tx) =>
  tx.mediaAsset.create({ data, select: mediaSelect });

export const update = (
  // The key too: a change made meanwhile must not be overwritten.
  { id, pathname }: { id: string; pathname: string },
  data: Prisma.MediaAssetUncheckedUpdateInput,
  tx: Tx,
) =>
  tx.mediaAsset.update({
    where: { id, pathname },
    data,
    select: mediaSelect,
  });

/** Names the file's new place. Nothing happens to one that was deleted or moved meanwhile. */
export const relocate = (
  from: { id: string; driver: string; pathname: string },
  to: { driver: MediaDriver; pathname: string },
  tx: Tx,
) =>
  tx.mediaAsset.updateMany({
    where: { id: from.id, driver: from.driver, pathname: from.pathname },
    data: to,
  });

export const remove = (id: string, tx: Tx) =>
  tx.mediaAsset.delete({ where: { id }, select: { id: true } });
