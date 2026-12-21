import {
  Bold,
  Code,
  Highlighter,
  Italic,
  type LucideIcon,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
} from "lucide-react";

import type { EditorFlags } from "./use-editor-flags";

/** The text marks: the flag that says whether it is on, its name and icon. */
export const MARKS = [
  ["bold", "Bold", Bold],
  ["italic", "Italic", Italic],
  ["underline", "Underline", Underline],
  ["strike", "Strikethrough", Strikethrough],
  ["code", "Inline code", Code],
  ["highlight", "Highlight", Highlighter],
  ["subscript", "Subscript", Subscript],
  ["superscript", "Superscript", Superscript],
] as const satisfies readonly (readonly [
  keyof EditorFlags,
  string,
  LucideIcon,
])[];
