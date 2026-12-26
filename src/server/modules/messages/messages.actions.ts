"use server";

import {
  changeMessagesSchema,
  contactMessageSchema,
  messageIdSchema,
  messageIdsSchema,
  setMessageStatusSchema,
} from "@/lib/schemas/messages";
import { adminAction, publicAction } from "@/server/core/action";
import { messageTags } from "./messages.constants";
import {
  changeMessages,
  deleteMessage,
  deleteMessages,
  setMessageStatus,
  submitContactMessage,
} from "./messages.service";

/** The public contact form. Validated, rate limited, and honeypot-checked in the service. */
export const submitContactAction = publicAction(
  "contact.submit",
  contactMessageSchema,
  async (data) => {
    await submitContactMessage(data);
  },
  { tags: messageTags.submit },
);

export const setMessageStatusAction = adminAction(
  "messages.setStatus",
  setMessageStatusSchema,
  async (data) => {
    await setMessageStatus(data.id, data.status);
  },
  { tags: messageTags.setStatus },
);

export const deleteMessageAction = adminAction(
  "messages.delete",
  messageIdSchema,
  async (data) => {
    await deleteMessage(data.id);
  },
  { tags: messageTags.remove },
);

/** Both answer with how many messages really changed. */
export const changeMessagesAction = adminAction(
  "messages.changeMany",
  changeMessagesSchema,
  (data) => changeMessages(data.ids, data.change),
  { tags: messageTags.bulk },
);

export const deleteMessagesAction = adminAction(
  "messages.deleteMany",
  messageIdsSchema,
  (data) => deleteMessages(data.ids),
  { tags: messageTags.bulk },
);
