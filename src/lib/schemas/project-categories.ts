import { z } from "zod";
import { idSchema, listBase, orderedIdsSchema, sortByParam } from "./common";
import { optionalText, slugSchema, sortOrderField } from "./form-helpers";

export const PROJECT_CATEGORY_SORT_KEYS = [
  "name",
  "slug",
  "sortOrder",
  "createdAt",
] as const;

export const projectCategoryListParamsSchema = z.object({
  ...listBase,
  sortBy: sortByParam(PROJECT_CATEGORY_SORT_KEYS, "sortOrder"),
  sortOrder: z.enum(["asc", "desc"]).catch("asc"),
});
export type ProjectCategoryListParams = z.output<
  typeof projectCategoryListParamsSchema
>;

export const projectCategoryBodySchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(60),
  slug: slugSchema,
  description: optionalText(z.string().trim().max(300)),
  // Left empty: last when creating, unchanged when editing.
  sortOrder: optionalText(sortOrderField),
});
export type ProjectCategoryInput = z.input<typeof projectCategoryBodySchema>;

export const createProjectCategorySchema = projectCategoryBodySchema;
export const updateProjectCategoryBodySchema = projectCategoryBodySchema;
export const updateProjectCategorySchema = projectCategoryBodySchema.extend({
  id: idSchema,
});
export type UpdateProjectCategoryInput = z.input<
  typeof updateProjectCategorySchema
>;
export const projectCategoryIdSchema = z.object({ id: idSchema });
export const reorderProjectCategoriesSchema = z.object({
  ids: orderedIdsSchema,
});
