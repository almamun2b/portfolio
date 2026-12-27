"use server";

import {
  updateAssistantSchema,
  updateBackgroundSchema,
  updateEditorsSchema,
  updateProfileSchema,
  updateSocialsSchema,
  updateStorageSchema,
} from "@/lib/schemas/settings";
import { adminAction } from "@/server/core/action";
import { settingsTags } from "./settings.constants";
import {
  updateAssistantEnabled,
  updateBackground,
  updateEditorPosts,
  updateProfile,
  updateSocials,
  updateStorageDriver,
} from "./settings.service";

export const updateAssistantAction = adminAction(
  "settings.updateAssistant",
  updateAssistantSchema,
  async ({ assistantEnabled }) => {
    await updateAssistantEnabled(assistantEnabled);
  },
  { tags: settingsTags.updateAssistant },
);

export const updateBackgroundAction = adminAction(
  "settings.updateBackground",
  updateBackgroundSchema,
  async ({ background }) => {
    await updateBackground(background);
  },
  { tags: settingsTags.updateBackground },
);

export const updateProfileAction = adminAction(
  "settings.updateProfile",
  updateProfileSchema,
  async (data) => {
    await updateProfile(data);
  },
  { tags: settingsTags.updateProfile },
);

export const updateSocialsAction = adminAction(
  "settings.updateSocials",
  updateSocialsSchema,
  async (data) => {
    await updateSocials(data);
  },
  { tags: settingsTags.updateSocials },
);

export const updateStorageAction = adminAction(
  "storage.update",
  updateStorageSchema,
  async ({ mediaDriver }) => {
    await updateStorageDriver(mediaDriver);
  },
  { tags: settingsTags.updateStorage },
);

export const updateEditorsAction = adminAction(
  "editorAccess.update",
  updateEditorsSchema,
  async ({ editorPosts }) => {
    await updateEditorPosts(editorPosts);
  },
  { tags: settingsTags.updateEditors },
);
