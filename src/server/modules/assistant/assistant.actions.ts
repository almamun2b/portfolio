"use server";

import {
  conversationIdSchema,
  updateKnowledgeSchema,
} from "@/lib/schemas/assistant";
import { adminAction } from "@/server/core/action";
import { deleteConversation, updateKnowledge } from "./assistant-admin.service";
import { assistantTags } from "./assistant.constants";

export const updateKnowledgeAction = adminAction(
  "assistant.sync",
  updateKnowledgeSchema,
  () => updateKnowledge(),
  { tags: assistantTags.sync },
);

export const deleteConversationAction = adminAction(
  "assistant.deleteConversation",
  conversationIdSchema,
  async ({ id }) => {
    await deleteConversation(id);
  },
  { tags: assistantTags.removeConversation },
);
