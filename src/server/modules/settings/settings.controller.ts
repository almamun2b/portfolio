import "server-only";
import {
  updateAssistantSchema,
  updateProfileSchema,
  updateSocialsSchema,
} from "@/lib/schemas/settings";
import { apiRoute } from "@/server/core/http/route";
import { settingsTags } from "./settings.constants";
import {
  getSettings,
  updateAssistantEnabled,
  updateProfile,
  updateSocials,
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
