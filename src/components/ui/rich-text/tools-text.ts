import {
  Baseline,
  Paintbrush,
  PilcrowLeft,
  PilcrowRight,
  Subscript,
  Superscript,
} from "lucide-react";

import { setDirection } from "./block-format";
import { CASE_ICONS } from "./case-icons";
import { applyCase, CASES } from "./change-case";
import { togglePainter } from "./format-painter";
import { MARKS } from "./marks";
import type { ToolContext, ToolItem } from "./toolbar-items";

const markTool = (
  { editor, flags }: ToolContext,
  name: (typeof MARKS)[number][0],
  extra: Partial<ToolItem> = {},
): ToolItem[] => {
  const found = MARKS.find(([mark]) => mark === name);
  if (!found) return [];
  const [mark, label, icon, shortcut] = found;
  return [
    {
      id: mark,
      group: "text",
      section: "Text",
      label,
      icon,
      shortcut,
      active: flags[mark],
      run: () => editor.chain().focus().toggleMark(mark).run(),
      ...extra,
    },
  ];
};

export const inlineCode = (context: ToolContext) =>
  markTool(context, "code", { group: "blocks", late: true });

export const textTools = (context: ToolContext): ToolItem[] => [
  ...markTool(context, "bold", { pinned: true }),
  ...markTool(context, "italic", { pinned: true }),
  ...markTool(context, "underline"),
  ...markTool(context, "strike"),
];

export function colorTools(context: ToolContext): ToolItem[] {
  const { editor, ink, mark } = context;
  return [
    {
      id: "color",
      group: "color",
      section: "Text",
      label: "Text colour",
      icon: Baseline,
      color: ink,
      panel: { label: "Text colours", name: "ink" },
      run: () => editor.chain().focus().setColor(ink).run(),
    },
    ...markTool(context, "highlight", {
      group: "color",
      color: mark ?? "var(--primary)",
      panel: { label: "Highlight colours", name: "mark" },
      run: () =>
        editor
          .chain()
          .focus()
          .toggleHighlight(mark ? { color: mark } : undefined)
          .run(),
    }),
  ];
}

/** A press changes the selected letters the way chosen last, whose sign the button shows; ▾ has all four. */
export function caseTool({
  editor,
  flags,
  letterCase,
  setLetterCase,
}: ToolContext): ToolItem {
  const disabled = !flags.selected;
  const last = CASES.find(({ id }) => id === letterCase) ?? CASES[0];
  return {
    id: "case",
    group: "more",
    section: "Text",
    label: "Change case",
    barLabel: `Change to ${last.label}`,
    icon: CASE_ICONS[last.id],
    late: true,
    disabled,
    reason: "Select some text first",
    run: () => applyCase(editor, last.id),
    options: {
      label: "Ways to change case",
      list: CASES.map(({ id, label }) => ({
        id: `case-${id}`,
        label,
        icon: CASE_ICONS[id],
        disabled,
        run: () => {
          setLetterCase(id);
          applyCase(editor, id);
        },
      })),
    },
  };
}

/** The rarer things to do with text: these live in the `+` menu. */
export function textMenuTools(context: ToolContext): ToolItem[] {
  const { editor, flags } = context;
  const tool = (item: Omit<ToolItem, "group" | "section">): ToolItem => ({
    group: "more",
    section: "Text",
    menuOnly: true,
    ...item,
  });
  return [
    ...markTool(context, "subscript", {
      group: "more",
      late: true,
      icon: Subscript,
    }),
    ...markTool(context, "superscript", {
      group: "more",
      late: true,
      icon: Superscript,
    }),
    tool({
      id: "painter",
      label: "Copy formatting",
      icon: Paintbrush,
      active: flags.painting,
      run: () => {
        togglePainter(editor);
      },
    }),
    tool({
      id: "ltr",
      label: "Left to right",
      icon: PilcrowRight,
      active: !flags.rtl,
      run: () => setDirection(editor, "ltr"),
    }),
    tool({
      id: "rtl",
      label: "Right to left",
      icon: PilcrowLeft,
      active: flags.rtl,
      run: () => setDirection(editor, "rtl"),
    }),
  ];
}
