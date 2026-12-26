import type { Editor } from "@tiptap/core";
import type { LucideIcon } from "lucide-react";

import type { TextSide } from "./align";
import type { LetterCase } from "./change-case";
import type { BlockCommand } from "./commands";
import { blockTools, insertTools } from "./tools-blocks";
import { caseTool, colorTools, textMenuTools, textTools } from "./tools-text";
import { paragraphTools } from "./tools-paragraph";
import { historyTools, moveTools, workTools } from "./tools-work";
import type { EditorFlags } from "./use-editor-flags";

/** The headings of the `+` menu, in order. */
export const SECTIONS = ["Insert", "Text", "Paragraph", "Tools"] as const;
export type Section = (typeof SECTIONS)[number];

/** One choice behind a tool's ▾. */
export interface ToolOption {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** Drawn before the name: "i, ii, iii". */
  sample?: string;
  active?: boolean;
  disabled?: boolean;
  shortcut?: string;
  run: () => void;
}

/** Tools whose ▾ opens a panel of its own. */
export type ToolPanel = "ink" | "mark" | "table";

/**
 * One tool of the editor. The bar and the `+` menu both read this list, so a tool is defined once and shows up
 * in exactly one of them: in the bar while it fits, in the menu when it does not.
 */
export interface ToolItem {
  id: string;
  /** Tools of one group sit together; a divider separates groups. */
  group: string;
  /** Its heading in the `+` menu. */
  section: Section;
  label: string;
  /** What its button in the bar does, when that is only one of its choices. */
  barLabel?: string;
  icon: LucideIcon;
  run: () => void;
  active?: boolean;
  disabled?: boolean;
  /** Why it is disabled, shown as its tooltip. */
  reason?: string;
  /** "Mod+Shift+L"; Mod is Ctrl, or ⌘ on a Mac. */
  shortcut?: string;
  /** What ▾ lists. */
  options?: { label: string; list: ToolOption[] };
  /** What ▾ opens instead of a list. */
  panel?: { label: string; name: ToolPanel };
  /** The button does nothing by itself: all of it opens the list. */
  listOnly?: boolean;
  /** The colour drawn under the icon. */
  color?: string;
  /** Never leaves the bar (the most used tools). */
  pinned?: boolean;
  /** Gets a place in the bar only when the others have theirs. */
  late?: boolean;
  /** At the right end of the bar. */
  end?: boolean;
  /** Only ever in the `+` menu: it is a rare tool. */
  menuOnly?: boolean;
}

export type DialogName =
  "link" | "characters" | "emoji" | "source" | "preview" | "check";

/** What the tools need besides the document. */
export interface ToolContext {
  editor: Editor;
  flags: EditorFlags;
  commands: BlockCommand[];
  /** The colours the two colour buttons put on; null is the site's own highlight. */
  ink: string;
  mark: string | null;
  /** The side the align button puts text on: the last one chosen. */
  side: TextSide;
  setSide: (side: TextSide) => void;
  /** The case chosen last, which the button puts on again. */
  letterCase: LetterCase;
  setLetterCase: (letterCase: LetterCase) => void;
  open: (dialog: DialogName) => void;
  /** Without it there is no preview. */
  canPreview: boolean;
  finding: boolean;
  toggleFind: () => void;
  full: boolean;
  toggleFull: () => void;
  spelling: boolean;
  toggleSpelling: () => void;
}

export function buildTools(context: ToolContext): ToolItem[] {
  return [
    ...historyTools(context),
    ...textTools(context),
    ...colorTools(context),
    ...paragraphTools(context),
    ...insertTools(context),
    ...blockTools(context),
    caseTool(context),
    ...moveTools(context),
    ...textMenuTools(context),
    ...workTools(context),
  ];
}
