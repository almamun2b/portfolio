"use server";

import {
  mediaIdSchema,
  mediaIdsSchema,
  prepareUploadSchema,
  replaceMediaSchema,
  saveUploadSchema,
  syncMediaSchema,
  updateMediaSchema,
} from "@/lib/schemas/media";
import { adminAction } from "@/server/core/action";
import { mediaTags } from "./media.constants";
import { deleteMedia, deleteMediaFiles } from "./media.delete";
import { syncMedia } from "./media.sync";
import { replaceMedia, updateMedia } from "./media.update";
import { prepareUpload, saveUpload } from "./media.upload";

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

export const syncMediaAction = adminAction(
  "storage.sync",
  syncMediaSchema,
  (data) => syncMedia(data),
  { tags: mediaTags.sync },
);

export const updateMediaAction = adminAction(
  "media.update",
  updateMediaSchema,
  (data) => updateMedia(data),
  { tags: mediaTags.update },
);

export const replaceMediaAction = adminAction(
  "media.replace",
  replaceMediaSchema,
  (data) => replaceMedia(data),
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

export const deleteMediaFilesAction = adminAction(
  "media.deleteMany",
  mediaIdsSchema,
  (data) => deleteMediaFiles(data.ids),
  { tags: mediaTags.removeMany },
);
