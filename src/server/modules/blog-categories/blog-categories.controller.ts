import "server-only";
import {
  blogCategoryBodySchema,
  blogCategoryIdSchema,
  blogCategoryListParamsSchema,
} from "@/lib/schemas/blog-categories";
import { AppError } from "@/server/core/errors/app-error";
import { apiRoute } from "@/server/core/http/route";
import { blogCategoryTags } from "./blog-categories.constants";
import {
  createBlogCategory,
  deleteBlogCategory,
  getBlogCategoryById,
  listBlogCategories,
  updateBlogCategory,
} from "./blog-categories.service";

export const listBlogCategoriesRoute = apiRoute(
  {
    name: "blogCategories.list",
    auth: "admin",
    query: blogCategoryListParamsSchema,
  },
  ({ query }) => listBlogCategories(query),
);

export const createBlogCategoryRoute = apiRoute(
  {
    name: "blogCategories.create",
    auth: "admin",
    body: blogCategoryBodySchema,
    status: 201,
    message: "Blog category created.",
    tags: () => blogCategoryTags.create(),
  },
  ({ body }) => createBlogCategory(body),
);

export const getBlogCategoryRoute = apiRoute(
  { name: "blogCategories.get", auth: "admin", params: blogCategoryIdSchema },
  async ({ params }) => {
    const category = await getBlogCategoryById(params.id);
    if (!category)
      throw AppError.notFound("That blog category no longer exists.");
    return category;
  },
);

export const updateBlogCategoryRoute = apiRoute(
  {
    name: "blogCategories.update",
    auth: "admin",
    params: blogCategoryIdSchema,
    body: blogCategoryBodySchema,
    message: "Blog category updated.",
    tags: ({ params }) => blogCategoryTags.update(params),
  },
  ({ params, body }) => updateBlogCategory({ id: params.id, ...body }),
);

export const deleteBlogCategoryRoute = apiRoute(
  {
    name: "blogCategories.delete",
    auth: "admin",
    params: blogCategoryIdSchema,
    message: "Blog category deleted.",
    tags: ({ params }) => blogCategoryTags.remove(params),
  },
  async ({ params }) => {
    await deleteBlogCategory(params.id);
    return null;
  },
);
