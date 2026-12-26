import { Link2, Omega, RemoveFormatting, Smile } from "lucide-react";

import { clearFormat } from "./clear-format";
import { MEDIA_NAMES } from "./media-commands";
import { mediaTool } from "./media-tools";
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
    ...MEDIA_NAMES.flatMap((name) => mediaTool(context, name)),
    ...block(context, "Table", {
      late: true,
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
  ];
}

export function blockTools(context: ToolContext): ToolItem[] {
  const { editor, flags } = context;
  const base = { group: "blocks", section: "Text", late: true } as const;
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
