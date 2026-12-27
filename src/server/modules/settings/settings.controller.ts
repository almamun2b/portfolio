import "server-only";
import {
  updateAssistantSchema,
  updateBackgroundSchema,
  updateEditorsSchema,
  updateProfileSchema,
  updateSocialsSchema,
  updateStorageSchema,
} from "@/lib/schemas/settings";
import { apiRoute } from "@/server/core/http/route";
import { settingsTags } from "./settings.constants";
import {
  getSettings,
  updateAssistantEnabled,
  updateBackground,
  updateEditorPosts,
  updateProfile,
  updateSocials,
  updateStorageDriver,
} from "./settings.service";

export const getSettingsRoute = apiRoute(
  { name: "settings.get", auth: "admin" },
  () => getSettings(),
);

export const updateAssistantRoute = apiRoute(
  {
    name: "settings.updateAssistant",
    auth: "admin",
    body: updateAssistantSchema,
    message: "Assistant visibility updated.",
    tags: () => settingsTags.updateAssistant(),
  },
  ({ body }) => updateAssistantEnabled(body.assistantEnabled),
);

export const updateBackgroundRoute = apiRoute(
  {
    name: "settings.updateBackground",
    auth: "admin",
    body: updateBackgroundSchema,
    message: "Background updated.",
    tags: () => settingsTags.updateBackground(),
  },
  ({ body }) => updateBackground(body.background),
);

export const updateProfileRoute = apiRoute(
  {
    name: "settings.updateProfile",
    auth: "admin",
    body: updateProfileSchema,
    message: "Profile updated.",
    tags: () => settingsTags.updateProfile(),
  },
  ({ body }) => updateProfile(body),
);

export const updateSocialsRoute = apiRoute(
  {
    name: "settings.updateSocials",
    auth: "admin",
    body: updateSocialsSchema,
    message: "Social links updated.",
    tags: () => settingsTags.updateSocials(),
  },
  ({ body }) => updateSocials(body),
);

export const updateStorageRoute = apiRoute(
  {
    name: "storage.update",
    auth: "admin",
    body: updateStorageSchema,
    message: "File storage updated.",
    tags: () => settingsTags.updateStorage(),
  },
  ({ body }) => updateStorageDriver(body.mediaDriver),
);

export const updateEditorsRoute = apiRoute(
  {
    name: "editorAccess.update",
    auth: "admin",
    body: updateEditorsSchema,
    message: "Editor access updated.",
    tags: () => settingsTags.updateEditors(),
  },
  ({ body }) => updateEditorPosts(body.editorPosts),
);
