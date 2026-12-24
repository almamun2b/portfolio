"use server";

import {
  createPostSchema,
  deletePostSchema,
  featurePostSchema,
  updatePostSchema,
} from "@/lib/schemas/posts";
import { adminAction } from "@/server/core/action";
import { postTags } from "./posts.constants";
import {
  createPost,
  deletePost,
  setFeaturedPost,
  updatePost,
} from "./posts.service";

export const createPostAction = adminAction(
  "post.create",
  createPostSchema,
  async (data) => {
    const post = await createPost(data);
    return { id: post.id, slug: post.slug };
  },
  { tags: postTags.create },
);

export const updatePostAction = adminAction(
  "post.update",
  updatePostSchema,
  async (data) => {
    const post = await updatePost(data);
    return { id: post.id, slug: post.slug };
  },
  { tags: postTags.update },
);

export const deletePostAction = adminAction(
  "post.delete",
  deletePostSchema,
  async (data) => {
    await deletePost(data.id, { everyCopy: data.everyCopy });
  },
  { tags: postTags.remove },
);

export const featurePostAction = adminAction(
  "post.feature",
  featurePostSchema,
  async (data) => {
    await setFeaturedPost(data.id, data.featured);
  },
  { tags: postTags.feature },
);
