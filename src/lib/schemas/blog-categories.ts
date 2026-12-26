import { z } from "zod";
import { idSchema, listBase, orderedIdsSchema, sortByParam } from "./common";
import { optionalText, slugSchema, sortOrderField } from "./form-helpers";

export const BLOG_CATEGORY_SORT_KEYS = [
  "name",
  "slug",
  "sortOrder",
  "createdAt",
] as const;

export const blogCategoryListParamsSchema = z.object({
  ...listBase,
  sortBy: sortByParam(BLOG_CATEGORY_SORT_KEYS, "sortOrder"),
  sortOrder: z.enum(["asc", "desc"]).catch("asc"),
});
export type BlogCategoryListParams = z.output<
  typeof blogCategoryListParamsSchema
>;

export const blogCategoryBodySchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(60),
  slug: slugSchema,
  description: optionalText(z.string().trim().max(300)),
  // Left empty: last when creating, unchanged when editing.
  sortOrder: optionalText(sortOrderField),
});
export type BlogCategoryInput = z.input<typeof blogCategoryBodySchema>;

export const createBlogCategorySchema = blogCategoryBodySchema;
export const updateBlogCategoryBodySchema = blogCategoryBodySchema;
export const updateBlogCategorySchema = blogCategoryBodySchema.extend({
  id: idSchema,
});
export type UpdateBlogCategoryInput = z.input<typeof updateBlogCategorySchema>;
export const blogCategoryIdSchema = z.object({ id: idSchema });
export const reorderBlogCategoriesSchema = z.object({
  ids: orderedIdsSchema,
});
