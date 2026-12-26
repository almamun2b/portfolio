import type { BlogCategoryDTO, Paginated } from "@/lib/dto";
import type {
  BlogCategoryInput,
  BlogCategoryListParams,
  UpdateBlogCategoryInput,
} from "@/lib/schemas/blog-categories";
import { blogCategoryBodySchema } from "@/lib/schemas/blog-categories";
import { renumber } from "@/lib/reorder";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { assertAdmin, requireAdmin } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import { QueryBuilder } from "query-builder-prisma";
import "server-only";
import { BLOG_CATEGORY_SEARCHABLE_FIELDS } from "./blog-categories.constants";
import {
  blogCategorySelect,
  isUniqueViolation,
  toBlogCategoryDTO,
  type BlogCategoryRow,
} from "./blog-categories.model";

const slugTaken = () =>
  AppError.conflict("That slug is already in use.", {
    slug: ["That slug is already in use."],
  });
const gone = () => AppError.notFound("That category no longer exists.");

/** The order of the public site; the id only settles equal names. */
const ORDER = [
  { sortOrder: "asc" as const },
  { name: "asc" as const },
  { id: "asc" as const },
];

// ---- reads -----------------------------------------------------------------

export async function listBlogCategories(
  params: BlogCategoryListParams,
): Promise<Paginated<BlogCategoryDTO>> {
  await requireAdmin();
  return listBlogCategoriesCached(params);
}

async function listBlogCategoriesCached(
  params: BlogCategoryListParams,
): Promise<Paginated<BlogCategoryDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.BLOG_CATEGORIES);
  cacheLife("admin");
  const { data, meta } = await new QueryBuilder(db.blogCategory)
    .search({
      searchText: params.searchTerm,
      fields: [...BLOG_CATEGORY_SEARCHABLE_FIELDS],
    })
    .orderBy([
      { [params.sortBy]: params.sortOrder },
      { name: "asc" },
      { id: "asc" },
    ])
    .paginate({ page: params.page, limit: params.limit })
    .select(blogCategorySelect)
    .executeWithMeta();
  return {
    data: data.map((row) => toBlogCategoryDTO(row as BlogCategoryRow)),
    meta,
  };
}

/** Every blog category, ordered, for pickers in the post form. */
export async function listAllBlogCategories(): Promise<BlogCategoryDTO[]> {
  await requireAdmin();
  return listAllBlogCategoriesCached();
}

async function listAllBlogCategoriesCached(): Promise<BlogCategoryDTO[]> {
  "use cache";
  cacheTag(CACHE_TAGS.BLOG_CATEGORIES);
  cacheLife("admin");
  const rows = await db.blogCategory.findMany({
    select: blogCategorySelect,
    orderBy: ORDER,
  });
  return rows.map(toBlogCategoryDTO);
}

export async function getBlogCategoryById(
  id: string,
): Promise<BlogCategoryDTO | null> {
  await requireAdmin();
  return getBlogCategoryByIdCached(id);
}

async function getBlogCategoryByIdCached(
  id: string,
): Promise<BlogCategoryDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.BLOG_CATEGORIES, CACHE_TAGS.blogCategory(id));
  cacheLife("admin");
  const row = await db.blogCategory.findUnique({
    where: { id },
    select: blogCategorySelect,
  });
  return row ? toBlogCategoryDTO(row) : null;
}

// ---- writes ----------------------------------------------------------------

export async function createBlogCategory(
  input: BlogCategoryInput,
): Promise<BlogCategoryDTO> {
  const actor = await assertAdmin();
  const data = blogCategoryBodySchema.parse(input);
  try {
    const row = await db.$transaction(async (tx) => {
      const last = await tx.blogCategory.aggregate({
        _max: { sortOrder: true },
      });
      const created = await tx.blogCategory.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          // A new category goes last unless the form gives a number.
          sortOrder: data.sortOrder ?? (last._max.sortOrder ?? -1) + 1,
        },
        select: blogCategorySelect,
      });
      await writeAudit(
        {
          actorId: actor.id,
          action: "blogCategory.create",
          targetType: "blogCategory",
          targetId: created.id,
          metadata: { slug: data.slug },
        },
        tx,
      );
      return created;
    });
    return toBlogCategoryDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

export async function updateBlogCategory(
  input: UpdateBlogCategoryInput,
): Promise<BlogCategoryDTO> {
  const actor = await assertAdmin();
  const { id, ...rest } = input;
  const data = blogCategoryBodySchema.parse(rest);
  const before = await db.blogCategory.findUnique({
    where: { id },
    select: { slug: true, name: true },
  });
  if (!before) throw gone();
  try {
    const row = await db.$transaction(async (tx) => {
      const updated = await tx.blogCategory.update({
        where: { id },
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          sortOrder: data.sortOrder,
        },
        select: blogCategorySelect,
      });
      await writeAudit(
        {
          actorId: actor.id,
          action: "blogCategory.update",
          targetType: "blogCategory",
          targetId: id,
          metadata: { from: before, to: { slug: data.slug, name: data.name } },
        },
        tx,
      );
      return updated;
    });
    return toBlogCategoryDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw slugTaken();
    throw error;
  }
}

export async function deleteBlogCategory(id: string): Promise<void> {
  const actor = await assertAdmin();
  const target = await db.blogCategory.findUnique({
    where: { id },
    select: { slug: true, _count: { select: { posts: true } } },
  });
  if (!target) throw gone();
  if (target._count.posts > 0) {
    throw AppError.conflict(
      `${String(target._count.posts)} post(s) use this category. Move them to another category first.`,
    );
  }
  await db.$transaction(async (tx) => {
    await writeAudit(
      {
        actorId: actor.id,
        action: "blogCategory.delete",
        targetType: "blogCategory",
        targetId: id,
        metadata: { slug: target.slug },
      },
      tx,
    );
    await tx.blogCategory.delete({ where: { id } });
  });
}

/** Puts the categories of one list page in the order of `ids`. */
export async function reorderBlogCategories(ids: string[]): Promise<void> {
  const actor = await assertAdmin();
  await db.$transaction(async (tx) => {
    const rows = await tx.blogCategory.findMany({
      select: { id: true, sortOrder: true },
      orderBy: ORDER,
    });
    const changes = renumber(rows, ids);
    if (!changes)
      throw AppError.conflict(
        "A category in this list no longer exists. Refresh the page and try again.",
      );
    for (const { id, sortOrder } of changes)
      await tx.blogCategory.update({
        where: { id },
        data: { sortOrder },
        select: { id: true },
      });
    await writeAudit(
      {
        actorId: actor.id,
        action: "blogCategory.reorder",
        targetType: "blogCategory",
        metadata: { ids },
      },
      tx,
    );
  });
}
