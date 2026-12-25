import { CACHE_TAGS, type MutationTags } from "@/server/core/cache";

export const PROJECT_CATEGORY_SEARCHABLE_FIELDS = [
  "name",
  "slug",
  "description",
] as const;

interface WithId {
  id: string;
}

// Project categories label projects on the public site, so every change
// also expires the projects list.
const publicLists = [CACHE_TAGS.PROJECTS];

export const projectCategoryTags = {
  create: () => [CACHE_TAGS.PROJECT_CATEGORIES, CACHE_TAGS.AUDIT],
  update: ({ id }: WithId) => [
    CACHE_TAGS.PROJECT_CATEGORIES,
    CACHE_TAGS.projectCategory(id),
    ...publicLists,
    CACHE_TAGS.AUDIT,
  ],
  remove: ({ id }: WithId) => [
    CACHE_TAGS.PROJECT_CATEGORIES,
    CACHE_TAGS.projectCategory(id),
    ...publicLists,
    CACHE_TAGS.AUDIT,
  ],
  // The public filters list categories in this order.
  reorder: () => [
    CACHE_TAGS.PROJECT_CATEGORIES,
    ...publicLists,
    CACHE_TAGS.AUDIT,
  ],
} satisfies MutationTags;
