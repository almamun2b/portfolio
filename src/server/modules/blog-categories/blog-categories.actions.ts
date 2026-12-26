"use server";

import {
  blogCategoryIdSchema,
  createBlogCategorySchema,
  reorderBlogCategoriesSchema,
  updateBlogCategorySchema,
} from "@/lib/schemas/blog-categories";
import { adminAction } from "@/server/core/action";
import { blogCategoryTags } from "./blog-categories.constants";
import {
  createBlogCategory,
  deleteBlogCategory,
  reorderBlogCategories,
  updateBlogCategory,
} from "./blog-categories.service";

export const createBlogCategoryAction = adminAction(
  "blogCategory.create",
  createBlogCategorySchema,
  async (data) => {
    await createBlogCategory(data);
  },
  { tags: blogCategoryTags.create },
);

export const updateBlogCategoryAction = adminAction(
  "blogCategory.update",
  updateBlogCategorySchema,
  async (data) => {
    await updateBlogCategory(data);
  },
  { tags: blogCategoryTags.update },
);

export const deleteBlogCategoryAction = adminAction(
  "blogCategory.delete",
  blogCategoryIdSchema,
  async (data) => {
    await deleteBlogCategory(data.id);
  },
  { tags: blogCategoryTags.remove },
);

export const reorderBlogCategoriesAction = adminAction(
  "blogCategory.reorder",
  reorderBlogCategoriesSchema,
  async (data) => {
    await reorderBlogCategories(data.ids);
  },
  { tags: blogCategoryTags.reorder },
);
