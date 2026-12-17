import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import type { PublicBlogCategory, PublicCategory } from "@/lib/schemas/content";
import { CACHE_TAGS } from "@/server/core/cache";
import { db } from "@/server/core/db";

/**
 * Project categories that have at least one published project, in the order
 * the owner set. They drive the /projects filter, the landing tabs, the
 * footer links, and the labels on case studies.
 */
export async function getProjectCategories(): Promise<PublicCategory[]> {
  "use cache";
  cacheTag(CACHE_TAGS.PROJECT_CATEGORIES, CACHE_TAGS.PROJECTS);
  cacheLife("days");
  const rows = await db.projectCategory.findMany({
    where: { projects: { some: { status: "PUBLISHED" } } },
    select: {
      slug: true,
      name: true,
      description: true,
      _count: { select: { projects: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    description: row.description,
    projectCount: row._count.projects,
  }));
}

/**
 * Blog categories that have at least one published post, in the order the
 * owner set. They drive the /blog filter and the labels on posts.
 */
export async function getBlogCategories(): Promise<PublicBlogCategory[]> {
  "use cache";
  cacheTag(CACHE_TAGS.BLOG_CATEGORIES, CACHE_TAGS.POSTS);
  cacheLife("days");
  const rows = await db.blogCategory.findMany({
    where: { posts: { some: { status: "PUBLISHED" } } },
    select: {
      slug: true,
      name: true,
      _count: { select: { posts: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    postCount: row._count.posts,
  }));
}
