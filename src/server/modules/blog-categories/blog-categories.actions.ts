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
  "blogCategories.create",
  createBlogCategorySchema,
  async (data) => {
    await createBlogCategory(data);
  },
  { tags: blogCategoryTags.create },
);

export const updateBlogCategoryAction = adminAction(
  "blogCategories.update",
  updateBlogCategorySchema,
  async (data) => {
    await updateBlogCategory(data);
  },
  { tags: blogCategoryTags.update },
);

export const deleteBlogCategoryAction = adminAction(
  "blogCategories.delete",
  blogCategoryIdSchema,
  async (data) => {
    await deleteBlogCategory(data.id);
  },
  { tags: blogCategoryTags.remove },
);

export const reorderBlogCategoriesAction = adminAction(
  "blogCategories.reorder",
  reorderBlogCategoriesSchema,
  async (data) => {
    await reorderBlogCategories(data.ids);
  },
  { tags: blogCategoryTags.reorder },
);
