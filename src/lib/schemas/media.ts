import { z } from "zod";
import { MEDIA_KINDS, MEDIA_VISIBILITIES } from "@/lib/media/rules";
import { MEDIA_DRIVERS } from "@/lib/media/storage-config";
import { idSchema, listBase, sortByParam, sortOrder } from "./common";
import { optionalText } from "./form-helpers";

export const MEDIA_SORT_KEYS = ["createdAt", "name", "size"] as const;

export const mediaListParamsSchema = z.object({
  ...listBase,
  kind: z.enum(MEDIA_KINDS).optional().catch(undefined),
  visibility: z.enum(MEDIA_VISIBILITIES).optional().catch(undefined),
  sortBy: sortByParam(MEDIA_SORT_KEYS, "createdAt"),
  sortOrder,
});
export type MediaListParams = z.output<typeof mediaListParamsSchema>;

const nameField = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(200, "Keep the name under 200 characters.");
const pixels = z.number().int().positive().max(100_000).nullish();

/** One step of copying older files to the store chosen in Settings. */
export const syncMediaSchema = z.object({
  /** The one the admin was shown, so a choice made elsewhere can't redirect it. */
  mediaDriver: z.enum(MEDIA_DRIVERS),
  after: idSchema.nullish(),
});
export type SyncMediaInput = z.output<typeof syncMediaSchema>;

/** Asked before a file is sent: where may it go? */
export const prepareUploadSchema = z.object({
  name: nameField,
  size: z.number().int().positive(),
  visibility: z.enum(MEDIA_VISIBILITIES).default("PUBLIC"),
});
export type PrepareUploadInput = z.output<typeof prepareUploadSchema>;

/** Sent after the file arrived in the store. */
export const saveUploadSchema = z.object({
  pathname: z.string().max(200),
  driver: z.enum(MEDIA_DRIVERS),
  name: nameField,
  width: pixels,
  height: pixels,
  /** Seconds. */
  duration: z.number().int().min(0).max(1_000_000).nullish(),
});
export type SaveUploadInput = z.output<typeof saveUploadSchema>;

export const mediaIdSchema = z.object({ id: idSchema });
/** Your profile picture: a file from the library, or null for none. */
export const profileImageSchema = z.object({ mediaId: idSchema.nullable() });
export const mediaBodySchema = z.object({
  name: nameField,
  alt: optionalText(z.string().trim().max(300)),
});
export const updateMediaSchema = mediaBodySchema.extend({ id: idSchema });
export type UpdateMediaInput = z.output<typeof updateMediaSchema>;
