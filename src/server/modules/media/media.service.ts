import type { Paginated, MediaDetailDTO, MediaDTO } from "@/lib/dto";
import { ownsFile, type MediaDriver } from "@/lib/media/storage-config";
import type { MediaListParams, UpdateMediaInput } from "@/lib/schemas/media";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { here } from "@/server/core/storage";
import { assertAdmin, requireAdmin } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import { QueryBuilder } from "query-builder-prisma";
import "server-only";
import { MEDIA_SEARCHABLE_FIELDS } from "./media.constants";
import {
  driverOf,
  mediaSelect,
  toMediaDTO,
  usedInPosts,
  usedInProjects,
} from "./media.model";
import { requireStorage } from "./media.storage";

const gone = () => AppError.notFound("That file no longer exists.");

// ---- reads (authorize first, then cached + tagged) -------------------------

export async function listMedia(
  params: MediaListParams,
): Promise<Paginated<MediaDTO>> {
  await requireAdmin();
  return listMediaCached(params);
}

async function listMediaCached(
  params: MediaListParams,
): Promise<Paginated<MediaDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.MEDIA);
  cacheLife("admin");
  const { data, meta } = await new QueryBuilder(db.mediaAsset)
    .search({
      searchText: params.searchTerm,
      fields: [...MEDIA_SEARCHABLE_FIELDS],
    })
    .filter({ kind: params.kind, visibility: params.visibility })
    .orderBy([{ [params.sortBy]: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(mediaSelect)
    .executeWithMeta();
  return { data: data.map(toMediaDTO), meta };
}

/** How many files there are and how much space they take. */
export async function getMediaTotals(): Promise<{
  count: number;
  size: number;
}> {
  await requireAdmin();
  return getMediaTotalsCached();
}

async function getMediaTotalsCached() {
  "use cache";
  cacheTag(CACHE_TAGS.MEDIA);
  cacheLife("admin");
  const { _count, _sum } = await db.mediaAsset.aggregate({
    _count: true,
    _sum: { size: true },
  });
  return { count: _count, size: _sum.size ?? 0 };
}

/** Null when the id doesn't exist (the page responds with notFound()). */
export async function getMediaById(id: string): Promise<MediaDetailDTO | null> {
  await requireAdmin();
  return getMediaByIdCached(id);
}

async function getMediaByIdCached(id: string): Promise<MediaDetailDTO | null> {
  "use cache";
  // The usage list follows posts and projects too.
  cacheTag(
    CACHE_TAGS.MEDIA,
    CACHE_TAGS.media(id),
    CACHE_TAGS.POSTS,
    CACHE_TAGS.PROJECTS,
  );
  cacheLife("admin");
  const row = await db.mediaAsset.findUnique({
    where: { id },
    select: {
      ...mediaSelect,
      uploadedBy: { select: { name: true, email: true } },
    },
  });
  if (!row) return null;
  return {
    ...toMediaDTO(row),
    uploadedBy: row.uploadedBy
      ? (row.uploadedBy.name ?? row.uploadedBy.email)
      : null,
    usage: await findUsage(row.url),
  };
}

/** Every post and project that shows the file, straight from the database. */
async function findUsage(url: string): Promise<MediaDetailDTO["usage"]> {
  const select = { id: true, title: true, status: true } as const;
  const orderBy = { title: "asc" } as const;
  const [posts, projects] = await Promise.all([
    db.post.findMany({ where: usedInPosts(url), select, orderBy }),
    db.project.findMany({ where: usedInProjects(url), select, orderBy }),
  ]);
  return [
    ...posts.map((post) => ({ type: "post" as const, ...post })),
    ...projects.map((project) => ({ type: "project" as const, ...project })),
  ];
}

/** Where the file at an address is; null when the library doesn't know it. Not for the public API. */
export async function findFile(
  url: string,
): Promise<{ driver: MediaDriver; pathname: string } | null> {
  const row = await db.mediaAsset.findUnique({
    where: { url },
    select: { driver: true, pathname: true },
  });
  return row && { driver: driverOf(row.driver), pathname: row.pathname };
}

// ---- writes ----------------------------------------------------------------

export async function updateMedia(input: UpdateMediaInput): Promise<MediaDTO> {
  const actor = await assertAdmin();
  const before = await db.mediaAsset.findUnique({
    where: { id: input.id },
    select: { name: true, alt: true },
  });
  if (!before) throw gone();
  const to = { name: input.name, alt: input.alt ?? null };
  const row = await db.$transaction(async (tx) => {
    const updated = await tx.mediaAsset.update({
      where: { id: input.id },
      data: to,
      select: mediaSelect,
    });
    await writeAudit(
      {
        actorId: actor.id,
        action: "media.update",
        targetType: "media",
        targetId: input.id,
        metadata: { from: before, to },
      },
      tx,
    );
    return updated;
  });
  return toMediaDTO(row);
}

/** Refuses while a post or project still shows the file, drafts included. */
export async function deleteMedia(id: string): Promise<void> {
  const actor = await assertAdmin();
  const target = await db.mediaAsset.findUnique({
    where: { id },
    select: {
      name: true,
      url: true,
      pathname: true,
      driver: true,
      environment: true,
    },
  });
  if (!target) throw gone();
  const usage = await findUsage(target.url);
  if (usage.length)
    throw AppError.conflict(
      `Still used in ${usage.map((item) => `“${item.title}”`).join(", ")}. Remove it there first.`,
    );
  // A preview deployment that shares the store must not delete live files.
  const driver = driverOf(target.driver);
  if (!ownsFile({ driver, environment: target.environment }, here))
    throw AppError.conflict(
      "This file belongs to another site or environment and can't be deleted from here.",
    );
  const storage = await requireStorage(driver);
  // The file goes first: if the row then fails to go, deleting again works,
  // while a file without a row could never be found.
  await storage.remove(target.pathname);
  await db.$transaction(async (tx) => {
    await writeAudit(
      {
        actorId: actor.id,
        action: "media.delete",
        targetType: "media",
        targetId: id,
        metadata: { name: target.name, pathname: target.pathname },
      },
      tx,
    );
    await tx.mediaAsset.delete({ where: { id } });
  });
}
