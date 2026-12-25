import { Link2, Omega, RemoveFormatting, Smile } from "lucide-react";

import { clearFormat } from "./clear-format";
import type { ToolContext, ToolItem } from "./toolbar-items";
import { inlineCode } from "./tools-text";

/** A block from the same list the "/" menu reads. */
const block = (
  { editor, commands }: ToolContext,
  title: string,
  extra: Partial<ToolItem> = {},
): ToolItem[] => {
  const command = commands.find((c) => c.title === title);
  if (!command) return [];
  return [
    {
      id: title,
      group: "insert",
      section: "Insert",
      label: title,
      icon: command.icon,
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

export function insertTools(context: ToolContext): ToolItem[] {
  const { flags, open } = context;
  const rare = { menuOnly: true };
  return [
    {
      id: "link",
      group: "insert",
      section: "Insert",
      label: "Link",
      icon: Link2,
      shortcut: "Mod+K",
      active: flags.link,
      pinned: true,
      run: () => {
        open("link");
      },
    },
    ...block(context, "Image"),
    ...block(context, "Video"),
    ...block(context, "Table", {
      active: flags.table,
      panel: { label: "Table size", name: "table" },
    }),
    ...block(context, "Callout", rare),
    ...block(context, "Divider", rare),
    {
      id: "characters",
      group: "insert",
      section: "Insert",
      label: "Special character",
      icon: Omega,
      menuOnly: true,
      run: () => {
        open("characters");
      },
    },
    {
      id: "emoji",
      group: "insert",
      section: "Insert",
      label: "Emoji",
      icon: Smile,
      menuOnly: true,
      run: () => {
        open("emoji");
      },
    },
    // Last: these need no media library.
    ...block(context, "Image from URL", rare),
    ...block(context, "Video from URL", rare),
    ...block(context, "Audio from URL", rare),
  ];
}

export function blockTools(context: ToolContext): ToolItem[] {
  const { editor, flags } = context;
  const base = { group: "blocks", section: "Text" } as const;
  return [
    ...block(context, "Quote", { ...base, active: flags.blockquote }),
    ...inlineCode(context),
    ...block(context, "Code", {
      ...base,
      label: "Code block",
      active: flags.codeLanguage !== null,
    }),
    {
      ...base,
      id: "clear",
      label: "Clear formatting",
      icon: RemoveFormatting,
      shortcut: "Mod+\\",
      run: () => clearFormat(editor),
    },
  ];
}
