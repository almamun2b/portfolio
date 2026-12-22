import type { Paginated, MediaDetailDTO, MediaDTO } from "@/lib/dto";
import { buildPathname, ownPathnameRule } from "@/lib/media/pathname";
import {
  checkMediaFile,
  mediaRule,
  type MediaVisibility,
} from "@/lib/media/rules";
import type {
  MediaListParams,
  PrepareUploadInput,
  UpdateMediaInput,
} from "@/lib/schemas/media";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { getStorage, mediaEnvironment } from "@/server/core/storage";
import { assertAdmin, requireAdmin } from "@/server/modules/auth/auth.guard";
import { randomBytes } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { QueryBuilder } from "query-builder-prisma";
import "server-only";
import { MEDIA_SEARCHABLE_FIELDS } from "./media.constants";
import {
  mediaSelect,
  toMediaDTO,
  usedInPosts,
  usedInProjects,
} from "./media.model";
import { uploadTarget, type UploadTarget } from "./media.upload";

const gone = () => AppError.notFound("That file no longer exists.");

const noStorage = (visibility: MediaVisibility) =>
  AppError.conflict(
    visibility === "PRIVATE"
      ? "Private files need a private Blob store, which is not set up yet."
      : "File storage is not set up yet. See the media page.",
  );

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

// ---- writes ----------------------------------------------------------------

/** Step 1 of an upload: checks the file's name and size, and says where to send it. */
export async function prepareUpload(
  input: PrepareUploadInput,
): Promise<UploadTarget> {
  const actor = await assertAdmin();
  const rule = mediaRule(input.name);
  const problem = checkMediaFile({ ...input, type: rule?.mimeType ?? "" });
  if (!rule || problem)
    throw AppError.badRequest(problem ?? "This file type isn't allowed.");
  const target = await uploadTarget(
    buildPathname({
      environment: mediaEnvironment,
      visibility: input.visibility,
      name: input.name,
      extension: rule.extension,
      random: randomBytes(6).toString("hex"),
      now: new Date(),
    }),
    rule,
    input.visibility,
    actor.id,
  );
  if (!target) throw noStorage(input.visibility);
  return target;
}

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
    select: { name: true, url: true, pathname: true, visibility: true },
  });
  if (!target) throw gone();
  const usage = await findUsage(target.url);
  if (usage.length)
    throw AppError.conflict(
      `Still used in ${usage.map((item) => `“${item.title}”`).join(", ")}. Remove it there first.`,
    );
  // A preview deployment that shares the store must not delete live files.
  if (!ownPathnameRule(target.pathname, mediaEnvironment))
    throw AppError.conflict(
      "This file belongs to another environment and can't be deleted from here.",
    );
  const storage = getStorage(target.visibility);
  if (!storage) throw noStorage(target.visibility);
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
