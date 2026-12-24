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

/** Everything but the text, which can be large. */
export function toPostSummary({ body: _body, ...post }: PostDTO) {
  return post;
}

export function toPostDTO(row: PostRow): PostDTO {
  return {
    id: row.id,
    slug: row.slug,
    language: row.language,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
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
