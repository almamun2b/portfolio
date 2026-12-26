import { CACHE_TAGS, type MutationTags } from "@/server/core/cache";

export const BLOG_CATEGORY_SEARCHABLE_FIELDS = [
  "name",
  "slug",
  "description",
] as const;

interface WithId {
  id: string;
}

// Blog categories label posts on the public site, so every change
// also expires the posts list.
const publicLists = [CACHE_TAGS.POSTS];

export const blogCategoryTags = {
  create: () => [CACHE_TAGS.BLOG_CATEGORIES, CACHE_TAGS.AUDIT],
  update: ({ id }: WithId) => [
    CACHE_TAGS.BLOG_CATEGORIES,
    CACHE_TAGS.blogCategory(id),
    ...publicLists,
    CACHE_TAGS.AUDIT,
  ],
  remove: ({ id }: WithId) => [
    CACHE_TAGS.BLOG_CATEGORIES,
    CACHE_TAGS.blogCategory(id),
    ...publicLists,
    CACHE_TAGS.AUDIT,
  ],
  // The public filters list categories in this order.
  reorder: () => [CACHE_TAGS.BLOG_CATEGORIES, ...publicLists, CACHE_TAGS.AUDIT],
} satisfies MutationTags;
