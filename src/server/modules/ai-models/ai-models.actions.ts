"use server";

import {
  aiProviderSchema,
  saveAiKeySchema,
  updateAiModelsSchema,
} from "@/lib/schemas/ai-models";
import { adminAction } from "@/server/core/action";
import { aiModelsTags } from "./ai-models.constants";
import {
  deleteAiKey,
  listAiModels,
  saveAiKey,
  updateAiModels,
} from "./ai-models.service";

// `assistant` is for admins only. There is no route in /api for these: a key
// should have as few ways in as possible.

export const updateAiModelsAction = adminAction(
  "assistant.updateModels",
  updateAiModelsSchema,
  async (data) => {
    await updateAiModels(data);
  },
  { tags: aiModelsTags.update },
);

export const saveAiKeyAction = adminAction(
  "assistant.saveKey",
  saveAiKeySchema,
  async ({ provider, apiKey }) => {
    await saveAiKey(provider, apiKey);
  },
  { tags: aiModelsTags.saveKey },
);

export const deleteAiKeyAction = adminAction(
  "assistant.deleteKey",
  aiProviderSchema,
  async ({ provider }) => {
    await deleteAiKey(provider);
  },
  { tags: aiModelsTags.deleteKey },
);

export const listAiModelsAction = adminAction(
  "assistant.listModels",
  aiProviderSchema,
  ({ provider }) => listAiModels(provider),
  { tags: aiModelsTags.list },
);
