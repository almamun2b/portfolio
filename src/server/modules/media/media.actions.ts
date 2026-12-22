"use server";

import {
  mediaIdSchema,
  prepareUploadSchema,
  saveUploadSchema,
  updateMediaSchema,
} from "@/lib/schemas/media";
import { adminAction } from "@/server/core/action";
import { mediaTags } from "./media.constants";
import { deleteMedia, prepareUpload, updateMedia } from "./media.service";
import { saveUpload } from "./media.upload";

export const prepareUploadAction = adminAction(
  "media.prepareUpload",
  prepareUploadSchema,
  (data) => prepareUpload(data),
  { tags: mediaTags.prepare },
);

export const saveUploadAction = adminAction(
  "media.create",
  saveUploadSchema,
  (data) => saveUpload(data),
  { tags: mediaTags.create },
);

export const updateMediaAction = adminAction(
  "media.update",
  updateMediaSchema,
  async (data) => {
    await updateMedia(data);
  },
  { tags: mediaTags.update },
);

export const deleteMediaAction = adminAction(
  "media.delete",
  mediaIdSchema,
  async (data) => {
    await deleteMedia(data.id);
  },
  { tags: mediaTags.remove },
);
