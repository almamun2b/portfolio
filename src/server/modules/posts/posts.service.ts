import type { Prisma } from "@/generated/prisma/client";
import type {
  Paginated,
  PostCopiesDTO,
  PostDTO,
  PostGroupDTO,
} from "@/lib/dto";
import { EDITOR_LANGUAGES } from "@/lib/post-language";
import { wrapTables } from "@/lib/rich-text/tables";
import {
  postBodySchema,
  type PostInput,
  type PostListParams,
  type UpdatePostInput,
} from "@/lib/schemas/posts";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { htmlToText, sanitizePostHtml } from "@/server/core/rich-text";
import { assertAdmin, requireAdmin } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import { QueryBuilder } from "query-builder-prisma";
import "server-only";
import { claimSlug, forgetSlug, moveSlug } from "../content/slug-redirects";
import { withCurrentAddresses } from "../media/media.addresses";
import { isUniqueViolation } from "../blog-categories/blog-categories.model";
import { POST_SEARCHABLE_FIELDS } from "./posts.constants";
import {
  postSelect,
  postSummarySelect,
  toPostDTO,
  toPostSummary,
  type PostRow,
} from "./posts.model";

const slugTaken = () =>
  AppError.conflict("That slug is already in use.", {
    slug: ["Another post in the same language already uses that slug."],
  });
const gone = () => AppError.notFound("That post no longer exists.");

// ---- reads -----------------------------------------------------------------

/** The article as the site would show it, cleaned the way saving does. */
export async function previewPost(body: string): Promise<string> {
  await assertAdmin();
  return wrapTables(await withCurrentAddresses(sanitizePostHtml(body)));
}

export async function listPosts(
  params: PostListParams,
): Promise<Paginated<PostDTO>> {
  await requireAdmin();
  return listPostsCached(params);
}

async function listPostsCached(
  params: PostListParams,
): Promise<Paginated<PostDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS);
  cacheLife("admin");
  const { data, meta } = await new QueryBuilder(db.post)
    .search({
      searchText: params.searchTerm,
      fields: [...POST_SEARCHABLE_FIELDS],
    })
    .filter({ status: params.status, language: params.language })
    .where(
      params.categoryId
        ? { blogCategories: { some: { id: params.categoryId } } }
        : {},
    )
    .orderBy([{ [params.sortBy]: params.sortOrder }, { id: "asc" }])
    .paginate({ page: params.page, limit: params.limit })
    .select(postSelect)
    .executeWithMeta();
  return { data: data.map((row) => toPostDTO(row as PostRow)), meta };
}

export async function getPostById(id: string): Promise<PostDTO | null> {
  await requireAdmin();
  return getPostByIdCached(id);
}

async function getPostByIdCached(id: string): Promise<PostDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS, CACHE_TAGS.post(id));
  cacheLife("admin");
  const row = await db.post.findUnique({ where: { id }, select: postSelect });
  return row ? toPostDTO(row) : null;
}

/** The admin list: one entry per post, its languages together. */
export async function listPostGroups(
  params: PostListParams,
): Promise<Paginated<PostGroupDTO>> {
  await requireAdmin();
  return listPostGroupsCached(params);
}

async function listPostGroupsCached({
  page,
  limit,
  searchTerm,
  status,
  categoryId,
  sortBy,
  sortOrder,
}: PostListParams): Promise<Paginated<PostGroupDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS);
  cacheLife("admin");
  // A post is listed when either copy matches.
  const where = {
    status,
    ...(categoryId ? { blogCategories: { some: { id: categoryId } } } : {}),
    ...(searchTerm
      ? {
          OR: POST_SEARCHABLE_FIELDS.map((field) => ({
            [field]: { contains: searchTerm, mode: "insensitive" as const },
          })),
        }
      : {}),
  };
  const [slugs, all] = await Promise.all([
    db.post.groupBy({
      by: ["slug"],
      where,
      orderBy: [{ _max: { [sortBy]: sortOrder } }, { slug: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.post.groupBy({ by: ["slug"], where }),
  ]);
  const rows = await db.post.findMany({
    where: { slug: { in: slugs.map((group) => group.slug) } },
    select: postSummarySelect,
  });
  const data = slugs.flatMap(({ slug }) => {
    const found = EDITOR_LANGUAGES.flatMap((language) =>
      rows.filter((row) => row.slug === slug && row.language === language),
    ).map(toPostSummary);
    const [main] = found;
    if (!main) return [];
    const copies = Object.fromEntries(
      found.map((copy) => [copy.language, copy]),
    );
    return [{ slug, featured: main.featured, main, copies }];
  });
  const total = all.length;
  return {
    data,
    meta: { page, limit, total, totalPage: Math.ceil(total / limit) },
  };
}

/** Every copy of the post that has this id; null when it is gone. */
export async function getPostCopies(id: string): Promise<PostCopiesDTO | null> {
  await requireAdmin();
  return getPostCopiesCached(id);
}

async function getPostCopiesCached(id: string): Promise<PostCopiesDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS, CACHE_TAGS.post(id));
  cacheLife("admin");
  const post = await db.post.findUnique({
    where: { id },
    select: { slug: true },
  });
  if (!post) return null;
  const rows = await db.post.findMany({
    where: { slug: post.slug },
    select: postSelect,
  });
  return Object.fromEntries(rows.map((row) => [row.language, toPostDTO(row)]));
}

// ---- writes ----------------------------------------------------------------

/** Publishing stamps `publishedAt` once; going back to draft keeps it. */
function resolvePublishedAt(
  status: "DRAFT" | "PUBLISHED",
  requested: Date | undefined,
  existing: Date | null,
): Date | null {
  if (status === "DRAFT") return requested ?? existing;
  return requested ?? existing ?? new Date();
}

async function toData(data: ReturnType<typeof postBodySchema.parse>) {
  if (data.coverUrl && !data.coverAlt) {
    throw AppError.validation("Describe the cover image.", {
      coverAlt: ["Describe the cover image for screen readers."],
    });
  }
  const body = await withCurrentAddresses(sanitizePostHtml(data.body));
  const bodyText = htmlToText(body);
  if (!bodyText && !body.includes("<img")) {
    throw AppError.validation("Write the post.", {
      body: ["The post is empty."],
    });
  }
  return {
    title: data.title,
    slug: data.slug,
    language: data.language,
    excerpt: data.excerpt,
    body,
    bodyText,
    coverUrl: data.coverUrl ? await withCurrentAddresses(data.coverUrl) : null,
    coverAlt: data.coverAlt ?? null,
    status: data.status,
    seoTitle: data.seoTitle ?? null,
    seoDescription: data.seoDescription ?? null,
  };
}

/** Gives the other languages of a post its categories, without counting as an edit of them. */
async function shareCategories(
  tx: Prisma.TransactionClient,
  {
    id,
    slug,
    categoryIds,
  }: { id: string; slug: string; categoryIds: string[] },
): Promise<void> {
  const copies = await tx.post.findMany({
    where: { slug, id: { not: id } },
    select: { id: true, updatedAt: true },
  });
  for (const copy of copies)
    await tx.post.update({
      where: { id: copy.id },
      data: {
        updatedAt: copy.updatedAt,
        blogCategories: { set: categoryIds.map((cid) => ({ id: cid })) },
      },
      select: { id: true },
    });
}

async function assertCategories(ids: string[] = []): Promise<void> {
  if (ids.length === 0) return;
  const found = await db.blogCategory.count({ where: { id: { in: ids } } });
  if (found !== ids.length) {
    throw AppError.validation("Unknown blog category.", {
      categoryIds: ["One of the selected blog categories no longer exists."],
    });
  }
}

export async function createPost(input: PostInput): Promise<PostDTO> {
  const actor = await assertAdmin();
  const parsed = postBodySchema.parse(input);
  const data = await toData(parsed);
  await assertCategories(parsed.categoryIds);
  try {
    const row = await db.$transaction(async (tx) => {
      await claimSlug(tx, "POST", data.slug);
      const translation = await tx.post.findFirst({
        where: { slug: data.slug },
        select: { featured: true, blogCategories: { select: { id: true } } },
      });
      const categoryIds =
        parsed.categoryIds ??
        translation?.blogCategories.map((category) => category.id) ??
        [];
      const created = await tx.post.create({
        data: {
          ...data,
          featured: translation?.featured ?? false,
          publishedAt: resolvePublishedAt(
            data.status,
            parsed.publishedAt,
            null,
          ),
          authorId: actor.id,
          blogCategories: {
            connect: categoryIds.map((id) => ({ id })),
          },
        },
        select: postSelect,
      });
      await shareCategories(tx, {
        id: created.id,
        slug: data.slug,
        categoryIds,
      });
      await writeAudit(
        {
          actorId: actor.id,
          action: "post.create",
          targetType: "post",
          targetId: created.id,
          metadata: {
            slug: data.slug,
            language: data.language,
            status: data.status,
          },
        },
        tx,
      );
      return created;
    });
    return toPostDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

export async function updatePost(input: UpdatePostInput): Promise<PostDTO> {
  const actor = await assertAdmin();
  const { id, ...rest } = input;
  const parsed = postBodySchema.parse(rest);
  const data = await toData(parsed);
  const { categoryIds } = parsed;
  const before = await db.post.findUnique({
    where: { id },
    select: { slug: true, language: true, status: true, publishedAt: true },
  });
  if (!before) throw gone();
  await assertCategories(categoryIds);
  try {
    const row = await db.$transaction(async (tx) => {
      const updated = await tx.post.update({
        where: { id },
        data: {
          ...data,
          publishedAt: resolvePublishedAt(
            data.status,
            parsed.publishedAt,
            before.publishedAt,
          ),
          ...(categoryIds && {
            blogCategories: { set: categoryIds.map((cid) => ({ id: cid })) },
          }),
        },
        select: postSelect,
      });
      // The slug is what ties a post to its translation, so it moves with it.
      if (data.slug !== before.slug) {
        const published = await tx.post.count({
          where: { slug: before.slug, publishedAt: { not: null } },
        });
        await moveSlug(tx, "POST", {
          from: before.slug,
          to: data.slug,
          wasPublic: published > 0 || before.publishedAt !== null,
        });
        await tx.post.updateMany({
          where: { slug: before.slug, id: { not: id } },
          data: { slug: data.slug },
        });
      }
      if (categoryIds)
        await shareCategories(tx, { id, slug: data.slug, categoryIds });
      await writeAudit(
        {
          actorId: actor.id,
          action: "post.update",
          targetType: "post",
          targetId: id,
          metadata: {
            from: {
              slug: before.slug,
              language: before.language,
              status: before.status,
            },
            to: {
              slug: data.slug,
              language: data.language,
              status: data.status,
            },
          },
        },
        tx,
      );
      return updated;
    });
    return toPostDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

/** Deletes one copy of a post, or with `everyCopy` the post in all languages. */
export async function deletePost(
  id: string,
  { everyCopy = false }: { everyCopy?: boolean } = {},
): Promise<void> {
  const actor = await assertAdmin();
  const target = await db.post.findUnique({
    where: { id },
    select: { slug: true },
  });
  if (!target) throw gone();
  await db.$transaction(async (tx) => {
    const copies = await tx.post.findMany({
      where: everyCopy ? { slug: target.slug } : { id },
      select: { id: true, slug: true, language: true, title: true },
    });
    for (const { id: targetId, ...metadata } of copies) {
      await writeAudit(
        {
          actorId: actor.id,
          action: "post.delete",
          targetType: "post",
          targetId,
          metadata,
        },
        tx,
      );
    }
    await tx.post.deleteMany({
      where: { id: { in: copies.map((copy) => copy.id) } },
    });
    if (!(await tx.post.count({ where: { slug: target.slug } })))
      await forgetSlug(tx, "POST", target.slug);
  });
}

/** Puts a post in the large card at the top of /blog, in place of the last one. */
export async function setFeaturedPost(
  id: string,
  featured: boolean,
): Promise<void> {
  const actor = await assertAdmin();
  const target = await db.post.findUnique({
    where: { id },
    select: { slug: true },
  });
  if (!target) throw gone();
  const { slug } = target;
  await db.$transaction(async (tx) => {
    // SQL, because Prisma would also move `updatedAt`, and the text didn't change.
    await tx.$executeRaw`UPDATE "Post" SET "featured" = ("slug" = ${slug} AND ${featured}) WHERE "featured" OR "slug" = ${slug}`;
    await writeAudit(
      {
        actorId: actor.id,
        action: "post.feature",
        targetType: "post",
        targetId: id,
        metadata: { slug, featured },
      },
      tx,
    );
  });
}
