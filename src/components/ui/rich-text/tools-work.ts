import {
  ArrowDown,
  ArrowUp,
  CodeXml,
  Eye,
  Maximize,
  Minimize,
  PersonStanding,
  Redo2,
  Search,
  SpellCheck,
  Undo2,
} from "lucide-react";

import { moveBlock } from "./commands";
import type { ToolContext, ToolItem } from "./toolbar-items";

export function historyTools({ editor, flags }: ToolContext): ToolItem[] {
  const base = { group: "history", section: "Tools" } as const;
  return [
    {
      ...base,
      id: "undo",
      label: "Undo",
      icon: Undo2,
      shortcut: "Mod+Z",
      disabled: !flags.canUndo,
      run: () => editor.chain().focus().undo().run(),
    },
    {
      ...base,
      id: "redo",
      label: "Redo",
      icon: Redo2,
      shortcut: "Mod+Shift+Z",
      disabled: !flags.canRedo,
      run: () => editor.chain().focus().redo().run(),
    },
  ];
}

export function moveTools({ editor }: ToolContext): ToolItem[] {
  const base = { group: "more", section: "Paragraph", late: true } as const;
  return [
    {
      ...base,
      id: "up",
      label: "Move block up",
      icon: ArrowUp,
      run: () => {
        moveBlock(editor, -1);
      },
    },
    {
      ...base,
      id: "down",
      label: "Move block down",
      icon: ArrowDown,
      run: () => {
        moveBlock(editor, 1);
      },
    },
  ];
}

/** Tools for the whole post rather than for a piece of it. */
export function workTools(context: ToolContext): ToolItem[] {
  const { flags, open, canPreview, full, finding, spelling } = context;
  const base = { group: "work", section: "Tools" } as const;
  const menu = { ...base, menuOnly: true };
  return [
    ...(canPreview
      ? [
          {
            ...base,
            id: "preview",
            label: "Preview",
            icon: Eye,
            end: true,
            run: () => {
              open("preview");
            },
          },
        ]
      : []),
    {
      ...base,
      id: "full",
      label: "Full screen",
      icon: full ? Minimize : Maximize,
      shortcut: "Mod+Shift+F",
      active: full,
      end: true,
      run: context.toggleFull,
    },
    {
      ...menu,
      id: "find",
      label: "Find and replace",
      icon: Search,
      shortcut: "Mod+F",
      active: finding,
      run: context.toggleFind,
    },
    {
      ...menu,
      id: "source",
      label: "Source code",
      icon: CodeXml,
      disabled: flags.uploading,
      reason: "Wait until the upload is done",
      run: () => {
        open("source");
      },
    },
    {
      ...menu,
      id: "check",
      label: "Accessibility check",
      icon: PersonStanding,
      run: () => {
        open("check");
      },
    },
    {
      ...menu,
      id: "spelling",
      label: "Spell check",
      icon: SpellCheck,
      active: spelling,
      run: context.toggleSpelling,
    },
  ];
}
