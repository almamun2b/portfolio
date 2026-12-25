import { z } from "zod";
import { MEDIA_KINDS, MEDIA_VISIBILITIES } from "@/lib/media/rules";
import { MEDIA_DRIVERS } from "@/lib/media/storage-config";
import { idSchema, listBase, sortByParam, sortOrder } from "./common";
import { fileNameOf } from "@/lib/media/pathname";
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
/** What src/components/media/fingerprint.ts makes of a file. */
const fingerprintField = z
  .string()
  .regex(/^(?:web|exact):[0-9a-f]{64}$/)
  .nullish();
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
  /** The file's fingerprint, to get the copy the library has instead of an upload. */
  reuse: fingerprintField,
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
  fingerprint: fingerprintField,
});
export type SaveUploadInput = z.output<typeof saveUploadSchema>;

export const mediaIdSchema = z.object({ id: idSchema });
/** Your profile picture: a file from the library, or null for none. */
export const profileImageSchema = z.object({ mediaId: idSchema.nullable() });
export const mediaBodySchema = z.object({
  name: nameField,
  /** Without it the file keeps the one it has. The extension may be left out. */
  fileName: z
    .string()
    .trim()
    .max(200, "Keep the file name under 200 characters.")
    .refine(
      (value) => fileNameOf(value) !== null,
      "Use English letters or numbers, such as team-photo.",
    )
    .optional(),
  alt: optionalText(z.string().trim().max(300)),
});
/** The files ticked on one page of the library (a page holds at most 100). */
export const mediaIdsSchema = z.object({
  ids: z
    .array(idSchema)
    .min(1, "Select at least one file.")
    .max(100, "Select at most 100 files.")
    .transform((ids) => [...new Set(ids)]),
});
export const updateMediaSchema = mediaBodySchema.extend({ id: idSchema });
/** `upload`: the file that was sent and takes the place of this one. */
export const replaceMediaSchema = z.object({
  id: idSchema,
  upload: saveUploadSchema,
});
export type ReplaceMediaInput = z.output<typeof replaceMediaSchema>;
export type UpdateMediaInput = z.output<typeof updateMediaSchema>;
