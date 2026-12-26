import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { PostDTO } from "@/lib/dto";
import { readingMinutes } from "@/server/core/rich-text";
import { blogCategoryRefSelect } from "../blog-categories/blog-categories.model";

export const postSelect = {
  id: true,
  slug: true,
  language: true,
  title: true,
  excerpt: true,
  body: true,
  bodyText: true,
  coverUrl: true,
  coverAlt: true,
  status: true,
  featured: true,
  publishedAt: true,
  seoTitle: true,
  seoDescription: true,
  createdAt: true,
  updatedAt: true,
  blogCategories: {
    select: blogCategoryRefSelect,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  },
} satisfies Prisma.PostSelect;

export type PostRow = Prisma.PostGetPayload<{ select: typeof postSelect }>;

/** For lists: everything but the article itself, which can be large. */
export const postSummarySelect = {
  ...postSelect,
  body: false,
} satisfies Prisma.PostSelect;

export type PostSummaryRow = Prisma.PostGetPayload<{
  select: typeof postSummarySelect;
}>;

export function toPostDTO(row: PostRow): PostDTO {
  return { ...toPostSummary(row), body: row.body };
}

export function toPostSummary(row: PostSummaryRow): Omit<PostDTO, "body"> {
  return {
    id: row.id,
    slug: row.slug,
    language: row.language,
    title: row.title,
    excerpt: row.excerpt,
    readingMinutes: readingMinutes(row.bodyText),
    coverUrl: row.coverUrl,
    coverAlt: row.coverAlt,
    status: row.status,
    featured: row.featured,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    categories: row.blogCategories,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
