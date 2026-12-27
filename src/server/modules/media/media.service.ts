import type { Paginated, MediaDetailDTO, MediaDTO } from "@/lib/dto";
import { partsOf } from "@/lib/media/pathname";
import type { MediaUsage } from "@/lib/media/rules";
import type { MediaDriver } from "@/lib/media/storage-config";
import type { MediaListParams } from "@/lib/schemas/media";
import { CACHE_TAGS } from "@/server/core/cache";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import { driverOf, toMediaDTO } from "./media.model";
import * as repo from "./media.repository";

/** Everything that can show a file. A read that says where files are used follows these too. */
const SHOWS_FILES = [
  CACHE_TAGS.POSTS,
  CACHE_TAGS.PROJECTS,
  CACHE_TAGS.USERS,
  CACHE_TAGS.SETTINGS,
] as const;

// ---- reads (authorize first, then cached + tagged) -------------------------

export async function listMedia(
  params: MediaListParams,
): Promise<Paginated<MediaDTO>> {
  await requireAccess("media");
  return listMediaCached(params);
}

async function listMediaCached(
  params: MediaListParams,
): Promise<Paginated<MediaDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.MEDIA, ...(params.usage ? SHOWS_FILES : []));
  cacheLife("admin");
  const { rows, meta } = await repo.findPage(params);
  return { data: rows.map(toMediaDTO), meta };
}

/** How many files there are and how much space they take: all, or those in use or not in use. */
export async function getMediaTotals(usage?: MediaUsage): Promise<{
  count: number;
  size: number;
}> {
  await requireAccess("media");
  return getMediaTotalsCached(usage);
}

async function getMediaTotalsCached(usage: MediaUsage | undefined) {
  "use cache";
  cacheTag(CACHE_TAGS.MEDIA, ...(usage ? SHOWS_FILES : []));
  cacheLife("admin");
  return repo.totals(usage);
}

/** Null when the id doesn't exist (the page responds with notFound()). */
export async function getMediaById(id: string): Promise<MediaDetailDTO | null> {
  await requireAccess("media");
  return getMediaByIdCached(id);
}

async function getMediaByIdCached(id: string): Promise<MediaDetailDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.MEDIA, CACHE_TAGS.media(id), ...SHOWS_FILES);
  cacheLife("admin");
  const row = await repo.findById(id);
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
  const { posts, projects, users, isCv } = await repo.findUses(url);
  return [
    ...posts.map((post) => ({ type: "post" as const, ...post })),
    ...projects.map((project) => ({ type: "project" as const, ...project })),
    ...users.map(({ id, name, email }) => ({
      type: "user" as const,
      id,
      title: name ?? email,
    })),
    ...(isCv
      ? [{ type: "profile" as const, id: "profile", title: "Your CV link" }]
      : []),
  ];
}

/** Where the file at an address is; null when the library doesn't know it. Not for the public API. */
export async function findFile(
  url: string,
): Promise<{ driver: MediaDriver; pathname: string; etag: string } | null> {
  const row = await repo.findByUrl(url);
  return (
    row && {
      driver: driverOf(row.driver),
      pathname: row.pathname,
      // A file that is replaced gets another name, which tells the two apart
      // where the address stays the same (/resume.pdf).
      etag: `"${row.id}-${row.size.toString(36)}-${partsOf(url).name}"`,
    }
  );
}

/** Which file of the library is at an address. */
export async function findFileId(url: string): Promise<string | null> {
  await requireAccess("media");
  return (await repo.findByUrl(url))?.id ?? null;
}
