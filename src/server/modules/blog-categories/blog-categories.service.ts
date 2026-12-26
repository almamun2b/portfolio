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
import { AppError } from "@/server/core/errors/app-error";
import { transaction } from "@/server/core/transaction";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import { isUniqueViolation, toBlogCategoryDTO } from "./blog-categories.model";
import * as repo from "./blog-categories.repository";

const slugTaken = () =>
  AppError.conflict("That slug is already in use.", {
    slug: ["That slug is already in use."],
  });
const gone = () => AppError.notFound("That category no longer exists.");

// ---- reads -----------------------------------------------------------------

export async function listBlogCategories(
  params: BlogCategoryListParams,
): Promise<Paginated<BlogCategoryDTO>> {
  await requireAccess("blogCategories");
  return listBlogCategoriesCached(params);
}

async function listBlogCategoriesCached(
  params: BlogCategoryListParams,
): Promise<Paginated<BlogCategoryDTO>> {
  "use cache";
  cacheTag(CACHE_TAGS.BLOG_CATEGORIES);
  cacheLife("admin");
  const { rows, meta } = await repo.findPage(params);
  return { data: rows.map(toBlogCategoryDTO), meta };
}

/** Every blog category, ordered, for pickers in the post form. */
export async function listAllBlogCategories(): Promise<BlogCategoryDTO[]> {
  await requireAccess("blogCategories");
  return listAllBlogCategoriesCached();
}

async function listAllBlogCategoriesCached(): Promise<BlogCategoryDTO[]> {
  "use cache";
  cacheTag(CACHE_TAGS.BLOG_CATEGORIES);
  cacheLife("admin");
  const rows = await repo.findAll();
  return rows.map(toBlogCategoryDTO);
}

export async function getBlogCategoryById(
  id: string,
): Promise<BlogCategoryDTO | null> {
  await requireAccess("blogCategories");
  return getBlogCategoryByIdCached(id);
}

async function getBlogCategoryByIdCached(
  id: string,
): Promise<BlogCategoryDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.BLOG_CATEGORIES, CACHE_TAGS.blogCategory(id));
  cacheLife("admin");
  const row = await repo.findById(id);
  return row ? toBlogCategoryDTO(row) : null;
}

// ---- writes ----------------------------------------------------------------

export async function createBlogCategory(
  input: BlogCategoryInput,
): Promise<BlogCategoryDTO> {
  const actor = await assertAccess("blogCategories");
  const data = blogCategoryBodySchema.parse(input);
  try {
    const row = await transaction(async (tx) => {
      const last = await repo.lastSortOrder(tx);
      const created = await repo.create(
        {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          // A new category goes last unless the form gives a number.
          sortOrder: data.sortOrder ?? (last ?? -1) + 1,
        },
        tx,
      );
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
  const actor = await assertAccess("blogCategories");
  const { id, ...rest } = input;
  const data = blogCategoryBodySchema.parse(rest);
  const before = await repo.findById(id);
  if (!before) throw gone();
  try {
    const row = await transaction(async (tx) => {
      const updated = await repo.update(
        id,
        {
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          sortOrder: data.sortOrder,
        },
        tx,
      );
      await writeAudit(
        {
          actorId: actor.id,
          action: "blogCategory.update",
          targetType: "blogCategory",
          targetId: id,
          metadata: {
            from: { slug: before.slug, name: before.name },
            to: { slug: data.slug, name: data.name },
          },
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
  const actor = await assertAccess("blogCategories");
  const target = await repo.findById(id);
  if (!target) throw gone();
  if (target._count.posts > 0) {
    throw AppError.conflict(
      `${String(target._count.posts)} post(s) use this category. Move them to another category first.`,
    );
  }
  await transaction(async (tx) => {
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
    await repo.remove(id, tx);
  });
}

/** Puts the categories of one list page in the order of `ids`. */
export async function reorderBlogCategories(ids: string[]): Promise<void> {
  const actor = await assertAccess("blogCategories");
  await transaction(async (tx) => {
    const rows = await repo.findOrder(tx);
    const changes = renumber(rows, ids);
    if (!changes)
      throw AppError.conflict(
        "A category in this list no longer exists. Refresh the page and try again.",
      );
    for (const { id, sortOrder } of changes)
      await repo.update(id, { sortOrder }, tx);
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
