import { z } from "zod";
import {
  emailSchema,
  idSchema,
  listBase,
  sortByParam,
  sortOrder,
} from "./common";
import { optionalText } from "./form-helpers";

export const MESSAGE_STATUSES = ["NEW", "READ", "ARCHIVED"] as const;
export const MESSAGE_SORT_KEYS = ["createdAt", "name", "status"] as const;

export const messageListParamsSchema = z.object({
  ...listBase,
  status: z.enum(MESSAGE_STATUSES).optional().catch(undefined),
  sortBy: sortByParam(MESSAGE_SORT_KEYS, "createdAt"),
  sortOrder,
});
export type MessageListParams = z.output<typeof messageListParamsSchema>;

/**
 * What the public contact form submits. `leave_empty` is the honeypot: people
 * never see it. Its name means nothing to a browser's autofill (`website` did),
 * and if something fills it anyway the visitor is told, so no real message is
 * lost in silence.
 */
export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: emailSchema,
  subject: optionalText(z.string().trim().max(120)),
  body: z
    .string()
    .trim()
    .min(10, "Write at least 10 characters.")
    .max(4000, "Keep the message under 4000 characters."),
  leave_empty: z
    .string()
    .max(
      0,
      "Your browser filled in a hidden field that only bots fill in, so the message was not sent. It is empty again: press Send message once more, or email me directly.",
    )
    .optional()
    .default(""),
});
export type ContactMessageInput = z.input<typeof contactMessageSchema>;

export const messageIdSchema = z.object({ id: idSchema });

export const MESSAGE_BULK_CHANGES = ["read", "archive", "restore"] as const;
/** The rows ticked on one page of the inbox (a page holds at most 100). */
export const messageIdsSchema = z.object({
  ids: z
    .array(idSchema)
    .min(1, "Select at least one message.")
    .max(100, "Select at most 100 messages.")
    .transform((ids) => [...new Set(ids)]),
});
export const changeMessagesSchema = messageIdsSchema.extend({
  change: z.enum(MESSAGE_BULK_CHANGES),
});

export const setMessageStatusBodySchema = z.object({
  status: z.enum(MESSAGE_STATUSES),
});
export const setMessageStatusSchema = setMessageStatusBodySchema.extend({
  id: idSchema,
});
