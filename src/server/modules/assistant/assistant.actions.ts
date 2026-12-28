"use server";

import {
  conversationIdSchema,
  updateKnowledgeSchema,
} from "@/lib/schemas/assistant";
import { testModelSchema } from "@/lib/schemas/ai-models";
import { adminAction } from "@/server/core/action";
import { deleteConversation, updateKnowledge } from "./assistant-admin.service";
import { testModel } from "./assistant.check";
import { assistantTags } from "./assistant.constants";

export const updateKnowledgeAction = adminAction(
  "assistant.sync",
  updateKnowledgeSchema,
  () => updateKnowledge(),
  { tags: assistantTags.sync },
);

export const testModelAction = adminAction(
  "assistant.testModel",
  testModelSchema,
  ({ model }) => testModel(model),
  { tags: assistantTags.testModel },
);

export const deleteConversationAction = adminAction(
  "assistant.deleteConversation",
  conversationIdSchema,
  async ({ id }) => {
    await deleteConversation(id);
  },
  { tags: assistantTags.removeConversation },
);
