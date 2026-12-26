import type { Paginated, MediaDetailDTO, MediaDTO } from "@/lib/dto";
import type { MediaDriver } from "@/lib/media/storage-config";
import type { MediaListParams } from "@/lib/schemas/media";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import { QueryBuilder } from "query-builder-prisma";
import "server-only";
import { MEDIA_SEARCHABLE_FIELDS } from "./media.constants";
import {
  driverOf,
  mediaSelect,
  toMediaDTO,
  usedAsCv,
  usedInPosts,
  usedInProjects,
} from "./media.model";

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
  // The usage list follows everything that can show a file.
  cacheTag(
    CACHE_TAGS.MEDIA,
    CACHE_TAGS.media(id),
    CACHE_TAGS.POSTS,
    CACHE_TAGS.PROJECTS,
    CACHE_TAGS.USERS,
    CACHE_TAGS.SETTINGS,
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

/** Everything that shows the file, straight from the database. */
export async function findUsage(url: string): Promise<MediaDetailDTO["usage"]> {
  const select = { id: true, title: true, status: true } as const;
  const orderBy = { title: "asc" } as const;
  const [posts, projects, users, cv] = await Promise.all([
    db.post.findMany({ where: usedInPosts(url), select, orderBy }),
    db.project.findMany({ where: usedInProjects(url), select, orderBy }),
    db.user.findMany({
      where: { image: { url } },
      select: { id: true, name: true, email: true },
      orderBy: { email: "asc" },
    }),
    db.siteSetting.count({ where: usedAsCv(url) }),
  ]);
  return [
    ...posts.map((post) => ({ type: "post" as const, ...post })),
    ...projects.map((project) => ({ type: "project" as const, ...project })),
    ...users.map(({ id, name, email }) => ({
      type: "user" as const,
      id,
      title: name ?? email,
    })),
    ...(cv
      ? [{ type: "profile" as const, id: "profile", title: "Your CV link" }]
      : []),
  ];
}

/** Where the file at an address is; null when the library doesn't know it. Not for the public API. */
export async function findFile(
  url: string,
): Promise<{ driver: MediaDriver; pathname: string; etag: string } | null> {
  const row = await db.mediaAsset.findUnique({
    where: { url },
    select: { id: true, size: true, driver: true, pathname: true },
  });
  return (
    row && {
      driver: driverOf(row.driver),
      pathname: row.pathname,
      // Another file always gets another address, so these two tell them apart.
      etag: `"${row.id}-${row.size.toString(36)}"`,
    }
  );
}
