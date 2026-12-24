import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import type { PostDTO } from "@/lib/dto";
import type { PostLanguage } from "@/lib/post-language";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";
import { postSelect, toPostDTO } from "../posts/posts.model";

// Blog posts live in Postgres (admin: /admin/blogs). Only PUBLISHED posts are
// read here, through cached, tagged getters, so /blog prerenders and an admin
// save refreshes it. The body is sanitized HTML (see core/rich-text.ts).

export type PostSummary = Omit<PostDTO, "body">;

function toSummary(post: PostDTO): PostSummary {
  const { body: _body, ...summary } = post;
  return summary;
}

/** Newest first. Summaries only: bodies can be large. */
export async function getPosts(
  filter: { category?: string; limit?: number } = {},
): Promise<PostSummary[]> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS, CACHE_TAGS.BLOG_CATEGORIES);
  cacheLife("days");
  const rows = await db.post.findMany({
    where: {
      status: "PUBLISHED",
      ...(filter.category
        ? { blogCategories: { some: { slug: filter.category } } }
        : {}),
    },
    select: postSelect,
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: filter.limit,
  });
  return rows.map((row) => toSummary(toPostDTO(row)));
}

/** One published post in one language; null when that copy isn't published. */
export async function getPostBySlug(
  slug: string,
  language: PostLanguage,
): Promise<PostDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS, CACHE_TAGS.BLOG_CATEGORIES);
  cacheLife("days");
  const row = await db.post.findFirst({
    where: { slug, language, status: "PUBLISHED" },
    select: postSelect,
  });
  return row ? toPostDTO(row) : null;
}

/** The languages a post is published in, English first. */
export async function getPostLanguages(slug: string): Promise<PostLanguage[]> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS);
  cacheLife("days");
  const rows = await db.post.findMany({
    where: { slug, status: "PUBLISHED" },
    select: { language: true },
    orderBy: { language: "asc" },
  });
  return rows.map((row) => row.language);
}

export async function getPostSlugs(language: PostLanguage): Promise<string[]> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS);
  cacheLife("days");
  const rows = await db.post.findMany({
    where: { status: "PUBLISHED", language },
    select: { slug: true },
    orderBy: [{ publishedAt: "desc" }],
  });
  return rows.map((r) => r.slug);
}
