import type { Editor } from "@tiptap/core";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Link2,
  type LucideIcon,
  Redo2,
  Undo2,
} from "lucide-react";

import { moveBlock, type BlockCommand } from "./commands";
import { MARKS } from "./marks";
import type { EditorFlags } from "./use-editor-flags";

/**
 * One tool of the editor. The bar and the `+` menu both read this list, so a tool is defined once and shows up
 * in exactly one of them: in the bar while it fits, in the menu when it does not.
 */
export interface ToolItem {
  id: string;
  /** Tools of one group sit together; a divider separates groups. */
  group: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
  active?: boolean;
  disabled?: boolean;
  /** Why it is disabled, shown as its tooltip. */
  reason?: string;
  /** Never leaves the bar (the most used tools). */
  pinned?: boolean;
  /** Brings its own control to the bar (the link popover), so it never goes into the menu. */
  custom?: "link";
  /** Only ever in the `+` menu: it is a rare block. */
  menuOnly?: boolean;
}

/** The group of the tools that take a web address; the `+` menu lists them under their own heading. */
export const WEB_GROUP = "web";

export function buildTools(
  editor: Editor,
  flags: EditorFlags,
  commands: BlockCommand[],
): ToolItem[] {
  const chain = () => editor.chain().focus();
  const block = (
    title: string,
    group: string,
    active: boolean,
    extra: Partial<ToolItem> = {},
  ): ToolItem[] => {
    const command = commands.find((c) => c.title === title);
    if (!command) return [];
    return [
      {
        id: title,
        group,
        label: title,
        icon: command.icon,
        active,
        run: () => {
          command.run(editor);
        },
        ...(command.disabled
          ? {
              disabled: true,
              reason: "The media library is not connected here",
            }
          : {}),
        ...extra,
      },
    ];
  };
  const marks = MARKS.map(([mark, label, icon]): ToolItem => ({
    id: mark,
    group: "text",
    label,
    icon,
    active: flags[mark],
    run: () => chain().toggleMark(mark).run(),
    pinned: mark === "bold" || mark === "italic",
  }));
  const [bold, italic, ...otherMarks] = marks;
  const link: ToolItem = {
    id: "link",
    group: "text",
    label: "Link",
    icon: Link2,
    active: flags.link,
    run: () => {
      // Never called: `custom: "link"` renders the link popover instead of a button.
    },
    pinned: true,
    custom: "link",
  };
  const align = (["left", "center", "right"] as const).map(
    (side, i): ToolItem => ({
      id: `align-${side}`,
      group: "align",
      label: `Align ${side}`,
      icon: [AlignLeft, AlignCenter, AlignRight][i] ?? AlignLeft,
      active: flags[side],
      run: () => chain().setTextAlign(side).run(),
    }),
  );
  const undoRedo: ToolItem[] = [
    {
      id: "undo",
      group: "history",
      label: "Undo",
      icon: Undo2,
      disabled: !flags.canUndo,
      run: () => chain().undo().run(),
    },
    {
      id: "redo",
      group: "history",
      label: "Redo",
      icon: Redo2,
      disabled: !flags.canRedo,
      run: () => chain().redo().run(),
    },
  ];
  const moveBlockTools: ToolItem[] = [
    {
      id: "up",
      group: "move",
      label: "Move block up",
      icon: ArrowUp,
      run: () => {
        moveBlock(editor, -1);
      },
    },
    {
      id: "down",
      group: "move",
      label: "Move block down",
      icon: ArrowDown,
      run: () => {
        moveBlock(editor, 1);
      },
    },
  ];

  return [
    // First, so Undo and Redo stay in the bar and only the least used tools go into the `+` menu.
    ...undoRedo,
    ...(bold && italic ? [bold, italic] : []),
    link,
    // The code block sits right after inline code, so the two code tools are side by side.
    ...otherMarks.flatMap((tool) =>
      tool.id === "code"
        ? [tool, ...block("Code", "text", flags.codeLanguage !== null)]
        : [tool],
    ),
    ...align,
    ...block("Bulleted list", "lists", flags.bulletList),
    ...block("Numbered list", "lists", flags.orderedList),
    ...block("Checklist", "lists", flags.taskList),
    ...block("Quote", "lists", flags.blockquote),
    ...block("Image", "insert", false),
    ...block("Video", "insert", false),
    ...block("Table", "insert", flags.table),
    ...moveBlockTools,
    ...block("Callout", "more", false, { menuOnly: true }),
    ...block("Divider", "more", false, { menuOnly: true }),
    // Last in the `+` menu, in a section of their own: they need no media library.
    ...block("Image from URL", WEB_GROUP, false, { menuOnly: true }),
    ...block("Video from URL", WEB_GROUP, false, { menuOnly: true }),
    ...block("Audio from URL", WEB_GROUP, false, { menuOnly: true }),
  ];
}
