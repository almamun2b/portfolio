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
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { htmlToText, sanitizePostHtml } from "@/server/core/rich-text";
import { assertAdmin, requireAdmin } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import { claimSlug, forgetSlug, moveSlug } from "../content/slug-redirects";
import { withCurrentAddresses } from "../media/media.addresses";
import { isUniqueViolation } from "../blog-categories/blog-categories.model";
import * as categories from "../blog-categories/blog-categories.repository";
import { toPostDTO, toPostSummary } from "./posts.model";
import * as repo from "./posts.repository";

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
  const { rows, meta } = await repo.findPage(params);
  return { data: rows.map(toPostDTO), meta };
}

export async function getPostById(id: string): Promise<PostDTO | null> {
  await requireAdmin();
  return getPostByIdCached(id);
}

async function getPostByIdCached(id: string): Promise<PostDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS, CACHE_TAGS.post(id));
  cacheLife("admin");
  const row = await repo.findById(id);
  return row ? toPostDTO(row) : null;
}

/** The admin list: one entry per post, its languages together. */
export async function listPostGroups(
  params: PostListParams,
): Promise<Paginated<PostGroupDTO>> {
  await requireAdmin();
  return listPostGroupsCached(params);
}

async function listPostGroupsCached(
  params: PostListParams,
): Promise<Paginated<PostGroupDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS);
  cacheLife("admin");
  const { slugs, total } = await repo.findSlugPage(params);
  const rows = await repo.findSummaries(slugs);
  const data = slugs.flatMap((slug) => {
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
  const { page, limit } = params;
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
  const post = await repo.findById(id);
  if (!post) return null;
  const rows = await repo.findCopies(post.slug);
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

async function assertCategories(ids: string[] = []): Promise<void> {
  if (ids.length === 0) return;
  const found = await categories.countByIds(ids);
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
    const row = await transaction(async (tx) => {
      await claimSlug(tx, "POST", data.slug);
      const translation = await repo.findTranslation(data.slug, tx);
      const categoryIds =
        parsed.categoryIds ??
        translation?.blogCategories.map((category) => category.id) ??
        [];
      const created = await repo.create(
        {
          ...data,
          featured: translation?.featured ?? false,
          publishedAt: resolvePublishedAt(
            data.status,
            parsed.publishedAt,
            null,
          ),
          authorId: actor.id,
        },
        categoryIds,
        tx,
      );
      await repo.shareCategories(
        {
          id: created.id,
          slug: data.slug,
          categoryIds,
        },
        tx,
      );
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
  const before = await repo.findById(id);
  if (!before) throw gone();
  await assertCategories(categoryIds);
  try {
    const row = await transaction(async (tx) => {
      const updated = await repo.update(
        id,
        {
          ...data,
          publishedAt: resolvePublishedAt(
            data.status,
            parsed.publishedAt,
            before.publishedAt,
          ),
        },
        categoryIds,
        tx,
      );
      // The slug is what ties a post to its translation, so it moves with it.
      if (data.slug !== before.slug) {
        const published = await repo.wasPublished(before.slug, tx);
        await moveSlug(tx, "POST", {
          from: before.slug,
          to: data.slug,
          wasPublic: published || before.publishedAt !== null,
        });
        await repo.moveCopies(before.slug, data.slug, id, tx);
      }
      if (categoryIds)
        await repo.shareCategories({ id, slug: data.slug, categoryIds }, tx);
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
  const target = await repo.findById(id);
  if (!target) throw gone();
  await transaction(async (tx) => {
    const copies = await repo.findForDelete(
      everyCopy ? { slug: target.slug } : { id },
      tx,
    );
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
    await repo.remove(
      copies.map((copy) => copy.id),
      tx,
    );
    if (!(await repo.countCopies(target.slug, tx)))
      await forgetSlug(tx, "POST", target.slug);
  });
}

/** Puts a post in the large card at the top of /blog, in place of the last one. */
export async function setFeaturedPost(
  id: string,
  featured: boolean,
): Promise<void> {
  const actor = await assertAdmin();
  const target = await repo.findById(id);
  if (!target) throw gone();
  const { slug } = target;
  await transaction(async (tx) => {
    await repo.setFeatured(slug, featured, tx);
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
