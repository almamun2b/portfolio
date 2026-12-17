import "server-only";
import {
  projectCategoryBodySchema,
  projectCategoryIdSchema,
  projectCategoryListParamsSchema,
} from "@/lib/schemas/project-categories";
import { AppError } from "@/server/core/errors/app-error";
import { apiRoute } from "@/server/core/http/route";
import { projectCategoryTags } from "./project-categories.constants";
import {
  createProjectCategory,
  deleteProjectCategory,
  getProjectCategoryById,
  listProjectCategories,
  updateProjectCategory,
} from "./project-categories.service";

export const listProjectCategoriesRoute = apiRoute(
  {
    name: "projectCategories.list",
    auth: "admin",
    query: projectCategoryListParamsSchema,
  },
  ({ query }) => listProjectCategories(query),
);

export const createProjectCategoryRoute = apiRoute(
  {
    name: "projectCategories.create",
    auth: "admin",
    body: projectCategoryBodySchema,
    status: 201,
    message: "Project category created.",
    tags: () => projectCategoryTags.create(),
  },
  ({ body }) => createProjectCategory(body),
);

export const getProjectCategoryRoute = apiRoute(
  {
    name: "projectCategories.get",
    auth: "admin",
    params: projectCategoryIdSchema,
  },
  async ({ params }) => {
    const category = await getProjectCategoryById(params.id);
    if (!category)
      throw AppError.notFound("That project category no longer exists.");
    return category;
  },
);

export const updateProjectCategoryRoute = apiRoute(
  {
    name: "projectCategories.update",
    auth: "admin",
    params: projectCategoryIdSchema,
    body: projectCategoryBodySchema,
    message: "Project category updated.",
    tags: ({ params }) => projectCategoryTags.update(params),
  },
  ({ params, body }) => updateProjectCategory({ id: params.id, ...body }),
);

export const deleteProjectCategoryRoute = apiRoute(
  {
    name: "projectCategories.delete",
    auth: "admin",
    params: projectCategoryIdSchema,
    message: "Project category deleted.",
    tags: ({ params }) => projectCategoryTags.remove(params),
  },
  async ({ params }) => {
    await deleteProjectCategory(params.id);
    return null;
  },
);
