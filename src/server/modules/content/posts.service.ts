import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import type { PostDTO } from "@/lib/dto";
import type { PostLanguage } from "@/lib/post-language";
import { ownImages, type ImageSizes } from "@/lib/rich-text/images";
import { CACHE_TAGS } from "@/server/core/cache";
import * as media from "../media/media.repository";
import { toPostDTO, toPostSummary } from "../posts/posts.model";
import * as posts from "../posts/posts.repository";

// Blog posts live in Postgres (admin: /admin/blogs). Only PUBLISHED posts are
// read here, through cached, tagged getters, so /blog prerenders and an admin
// save refreshes it. The body is sanitized HTML (see core/rich-text.ts).

export type PostSummary = Omit<PostDTO, "body">;

/** Newest first. Summaries only: bodies can be large. */
export async function getPosts(
  filter: { category?: string; limit?: number } = {},
): Promise<PostSummary[]> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS, CACHE_TAGS.BLOG_CATEGORIES);
  cacheLife("days");
  const rows = await posts.findPublished(filter);
  return rows.map(toPostSummary);
}

/** One published post in one language; null when that copy isn't published. */
export async function getPostBySlug(
  slug: string,
  language: PostLanguage,
): Promise<PostDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS, CACHE_TAGS.BLOG_CATEGORIES);
  cacheLife("days");
  const row = await posts.findPublishedCopy(slug, language);
  return row ? toPostDTO(row) : null;
}

/**
 * The sizes of the library's pictures in a post, so each keeps its place while
 * it loads. Read when the post is shown, not stored with it: a picture can be
 * replaced by one of another shape.
 */
export async function getPostImageSizes(html: string): Promise<ImageSizes> {
  const urls = ownImages(html);
  if (!urls.length) return {};
  return readImageSizes(urls);
}

async function readImageSizes(urls: string[]): Promise<ImageSizes> {
  "use cache";
  cacheTag(CACHE_TAGS.MEDIA, CACHE_TAGS.POSTS);
  cacheLife("days");
  const rows = await media.findSizes(urls);
  return Object.fromEntries(
    rows.flatMap(({ url, width, height }) =>
      width && height ? [[url, { width, height }]] : [],
    ),
  );
}

/** The languages a post is published in, English first. */
export async function getPostLanguages(slug: string): Promise<PostLanguage[]> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS);
  cacheLife("days");
  return posts.findPublishedLanguages(slug);
}

export async function getPostSlugs(language: PostLanguage): Promise<string[]> {
  "use cache";
  cacheTag(CACHE_TAGS.POSTS);
  cacheLife("days");
  return posts.findPublishedSlugs(language);
}
