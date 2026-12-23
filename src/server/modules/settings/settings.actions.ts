"use server";

import {
  updateAssistantSchema,
  updateProfileSchema,
  updateSocialsSchema,
  updateStorageSchema,
} from "@/lib/schemas/settings";
import { adminAction } from "@/server/core/action";
import { settingsTags } from "./settings.constants";
import {
  updateAssistantEnabled,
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
  "settings.updateStorage",
  updateStorageSchema,
  async ({ mediaDriver }) => {
    await updateStorageDriver(mediaDriver);
  },
  { tags: settingsTags.updateStorage },
);
