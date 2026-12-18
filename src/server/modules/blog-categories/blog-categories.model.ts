import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { BlogCategoryDTO, BlogCategoryRefDTO } from "@/lib/dto";

export const blogCategoryRefSelect = {
  id: true,
  slug: true,
  name: true,
} satisfies Prisma.BlogCategorySelect;

export const blogCategorySelect = {
  ...blogCategoryRefSelect,
  description: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { posts: true } },
} satisfies Prisma.BlogCategorySelect;

export type BlogCategoryRow = Prisma.BlogCategoryGetPayload<{
  select: typeof blogCategorySelect;
}>;

export function toBlogCategoryDTO(row: BlogCategoryRow): BlogCategoryDTO {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    sortOrder: row.sortOrder,
    postCount: row._count.posts,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toBlogCategoryRef(row: BlogCategoryRefDTO): BlogCategoryRefDTO {
  return { id: row.id, slug: row.slug, name: row.name };
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}
