import { z } from "zod";

import { colorOf } from "./colors";
import { fontOf } from "./fonts";

/** The stored shape of an article: a TipTap (ProseMirror) document with an allow-list of nodes and marks. */
export const NODE_TYPES = [
  "doc",
  "paragraph",
  "lede",
  "heading",
  "text",
  "bulletList",
  "orderedList",
  "listItem",
  "taskList",
  "taskItem",
  "blockquote",
  "callout",
  "codeBlock",
  "horizontalRule",
  "hardBreak",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "mediaImage",
  "mediaVideo",
  "videoEmbed",
  "audioFile",
] as const;

const SIMPLE_MARKS = [
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "subscript",
  "superscript",
] as const;

/** The text sizes the editor offers, in px. Anything outside this range is not stored. */
export const FONT_SIZE_MIN = 8;
export const FONT_SIZE_MAX = 96;

/** "18px" -> 18; anything that is not a plain px value inside the range is no size at all. */
export function fontSizeOf(value: unknown): number | null {
  const match =
    typeof value === "string" ? /^(\d{1,2}(?:\.\d)?)px$/.exec(value) : null;
  const size = match ? Number(match[1]) : NaN;
  return size >= FONT_SIZE_MIN && size <= FONT_SIZE_MAX ? size : null;
}

export const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;

const mark = z.union([
  z.object({ type: z.enum(SIMPLE_MARKS) }),
  z.object({
    type: z.literal("textStyle"),
    attrs: z.looseObject({
      fontSize: z
        .string()
        .refine((v) => fontSizeOf(v) !== null, "Use a size from 8px to 96px.")
        .nullish(),
      fontFamily: z
        .string()
        .refine((v) => fontOf(v) !== null, "Choose a font from the list.")
        .nullish(),
      color: z
        .string()
        .refine((v) => colorOf("ink", v) !== null, "Choose a colour.")
        .nullish(),
    }),
  }),
  z.object({
    type: z.literal("highlight"),
    attrs: z
      .looseObject({
        color: z
          .string()
          .refine((v) => colorOf("mark", v) !== null, "Choose a colour.")
          .nullish(),
      })
      .optional(),
  }),
  z.object({
    type: z.literal("link"),
    attrs: z.looseObject({ href: z.string().max(2000).regex(SAFE_HREF) }),
  }),
]);

export interface RichNode {
  type: (typeof NODE_TYPES)[number];
  attrs?: Record<string, string | number | boolean | null> | undefined;
  content?: RichNode[] | undefined;
  text?: string | undefined;
  marks?: z.infer<typeof mark>[] | undefined;
}

const node: z.ZodType<RichNode> = z.lazy(() =>
  z.object({
    type: z.enum(NODE_TYPES),
    attrs: z
      .record(
        z.string(),
        z.union([z.string(), z.number(), z.boolean(), z.null()]),
      )
      .optional(),
    content: z.array(node).max(2000).optional(),
    text: z.string().max(50_000).optional(),
    marks: z.array(mark).max(10).optional(),
  }),
);

const MAX_BYTES = 400_000;

export const richDoc = z
  .object({ type: z.literal("doc"), content: z.array(node).max(2000) })
  .refine(
    (doc) => JSON.stringify(doc).length <= MAX_BYTES,
    "The article is too long.",
  );

export type RichDoc = z.infer<typeof richDoc>;
export type RichMark = z.infer<typeof mark>;
