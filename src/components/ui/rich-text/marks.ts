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

/** The text marks: the flag that says whether it is on, its name, icon and keys. */
export const MARKS = [
  ["bold", "Bold", Bold, "Mod+B"],
  ["italic", "Italic", Italic, "Mod+I"],
  ["underline", "Underline", Underline, "Mod+U"],
  ["strike", "Strikethrough", Strikethrough, "Mod+Shift+S"],
  ["code", "Inline code", Code, "Mod+E"],
  ["highlight", "Highlight", Highlighter, "Mod+Shift+H"],
  ["subscript", "Subscript", Subscript, "Mod+,"],
  ["superscript", "Superscript", Superscript, "Mod+."],
] as const satisfies readonly (readonly [
  keyof EditorFlags,
  string,
  LucideIcon,
  string,
])[];
