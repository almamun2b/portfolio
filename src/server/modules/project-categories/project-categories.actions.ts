"use server";

import {
  projectCategoryIdSchema,
  createProjectCategorySchema,
  reorderProjectCategoriesSchema,
  updateProjectCategorySchema,
} from "@/lib/schemas/project-categories";
import { adminAction } from "@/server/core/action";
import { projectCategoryTags } from "./project-categories.constants";
import {
  createProjectCategory,
  deleteProjectCategory,
  reorderProjectCategories,
  updateProjectCategory,
} from "./project-categories.service";

export const createProjectCategoryAction = adminAction(
  "projectCategories.create",
  createProjectCategorySchema,
  async (data) => {
    await createProjectCategory(data);
  },
  { tags: projectCategoryTags.create },
);

export const updateProjectCategoryAction = adminAction(
  "projectCategories.update",
  updateProjectCategorySchema,
  async (data) => {
    await updateProjectCategory(data);
  },
  { tags: projectCategoryTags.update },
);

export const deleteProjectCategoryAction = adminAction(
  "projectCategories.delete",
  projectCategoryIdSchema,
  async (data) => {
    await deleteProjectCategory(data.id);
  },
  { tags: projectCategoryTags.remove },
);

export const reorderProjectCategoriesAction = adminAction(
  "projectCategories.reorder",
  reorderProjectCategoriesSchema,
  async (data) => {
    await reorderProjectCategories(data.ids);
  },
  { tags: projectCategoryTags.reorder },
);
