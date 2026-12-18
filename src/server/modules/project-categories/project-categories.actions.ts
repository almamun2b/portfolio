"use server";

import {
  projectCategoryIdSchema,
  createProjectCategorySchema,
  updateProjectCategorySchema,
} from "@/lib/schemas/project-categories";
import { adminAction } from "@/server/core/action";
import { projectCategoryTags } from "./project-categories.constants";
import {
  createProjectCategory,
  deleteProjectCategory,
  updateProjectCategory,
} from "./project-categories.service";

export const createProjectCategoryAction = adminAction(
  "projectCategory.create",
  createProjectCategorySchema,
  async (data) => {
    await createProjectCategory(data);
  },
  { tags: projectCategoryTags.create },
);

export const updateProjectCategoryAction = adminAction(
  "projectCategory.update",
  updateProjectCategorySchema,
  async (data) => {
    await updateProjectCategory(data);
  },
  { tags: projectCategoryTags.update },
);

export const deleteProjectCategoryAction = adminAction(
  "projectCategory.delete",
  projectCategoryIdSchema,
  async (data) => {
    await deleteProjectCategory(data.id);
  },
  { tags: projectCategoryTags.remove },
);
