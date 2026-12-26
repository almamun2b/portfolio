import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { BlogCategoryListParams } from "@/lib/schemas/blog-categories";
import { db } from "@/server/core/db";
import type { Tx } from "@/server/core/transaction";
import { QueryBuilder } from "query-builder-prisma";
import { BLOG_CATEGORY_SEARCHABLE_FIELDS } from "./blog-categories.constants";
import {
  blogCategorySelect,
  type BlogCategoryRow,
} from "./blog-categories.model";

/** The order of the public site; the id only settles equal names. */
const ORDER = [
  { sortOrder: "asc" as const },
  { name: "asc" as const },
  { id: "asc" as const },
];

export async function findPage(params: BlogCategoryListParams) {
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
  return { rows: data as BlogCategoryRow[], meta };
}

export const findAll = () =>
  db.blogCategory.findMany({ select: blogCategorySelect, orderBy: ORDER });

export const findById = (id: string) =>
  db.blogCategory.findUnique({ where: { id }, select: blogCategorySelect });

export const findOrder = (tx: Tx) =>
  tx.blogCategory.findMany({
    select: { id: true, sortOrder: true },
    orderBy: ORDER,
  });

/** How many of these ids exist. */
export const countByIds = (ids: string[]) =>
  db.blogCategory.count({ where: { id: { in: ids } } });

/** The highest number in use, or null while there is no category. */
export async function lastSortOrder(tx: Tx): Promise<number | null> {
  const last = await tx.blogCategory.aggregate({ _max: { sortOrder: true } });
  return last._max.sortOrder;
}

export const create = (data: Prisma.BlogCategoryCreateInput, tx: Tx) =>
  tx.blogCategory.create({ data, select: blogCategorySelect });

export const update = (
  id: string,
  data: Prisma.BlogCategoryUpdateInput,
  tx: Tx,
) =>
  tx.blogCategory.update({ where: { id }, data, select: blogCategorySelect });

export const remove = (id: string, tx: Tx) =>
  tx.blogCategory.delete({ where: { id }, select: { id: true } });

/** The categories of something published, in the owner's order, each with how much of it there is. */
export const findPublished = () =>
  db.blogCategory.findMany({
    where: { posts: { some: { status: "PUBLISHED" } } },
    select: {
      slug: true,
      name: true,
      _count: { select: { posts: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
