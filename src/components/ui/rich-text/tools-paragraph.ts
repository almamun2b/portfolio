import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  IndentDecrease,
  IndentIncrease,
  List,
  ListChecks,
  ListOrdered,
} from "lucide-react";

import { LINE_HEIGHTS } from "@/lib/rich-text/block-style";
import { BULLET_STYLES, NUMBER_STYLES } from "@/lib/rich-text/list-styles";

import { selectedMedia, setAlign, type TextSide } from "./align";
import { moveIndent, setLineHeight } from "./block-format";
import { LineSpacing } from "./line-height-icon";
import { setListStyle } from "./lists";
import type { ToolContext, ToolItem } from "./toolbar-items";

const SIDES = [
  { side: "left", label: "Align left", icon: AlignLeft, key: "L" },
  { side: "center", label: "Align center", icon: AlignCenter, key: "E" },
  { side: "right", label: "Align right", icon: AlignRight, key: "R" },
  { side: "justify", label: "Justify", icon: AlignJustify, key: "J" },
] as const;
/** Where the button moves a block whose usual side was the last one chosen. */
const SPARE = { left: "center", right: "center", center: "left" } as const;

const sideOf = (side: TextSide) =>
  SIDES.find((item) => item.side === side) ?? SIDES[0];

/**
 * The icon is always the side the text is on, the one ticked in the list. A
 * press moves the text to the side chosen last, and the next one moves it back.
 */
function alignTool({ editor, flags, side, setSide }: ToolContext): ToolItem {
  const media = selectedMedia(editor) !== null;
  const usual = media ? "center" : flags.rtl ? "right" : "left";
  const current = flags.side ?? usual;
  // The last side chosen, unless this block is there already or can't go there.
  const other = side === usual || (media && side === "justify");
  const next = current !== usual ? usual : other ? SPARE[usual] : side;
  return {
    id: "align",
    group: "paragraph",
    section: "Paragraph",
    label: "Align",
    barLabel: `${sideOf(current).label}. Press to ${sideOf(next).label.toLowerCase()}`,
    icon: sideOf(current).icon,
    run: () => setAlign(editor, next),
    options: {
      label: "Alignment",
      list: SIDES.filter((item) => !media || item.side !== "justify").map(
        (item) => ({
          id: `align-${item.side}`,
          label: item.label,
          icon: item.icon,
          shortcut: `Mod+Shift+${item.key}`,
          active: item.side === current,
          run: () => {
            if (item.side !== usual) setSide(item.side);
            setAlign(editor, item.side);
          },
        }),
      ),
    },
  };
}

function lineHeightTool({ editor, flags }: ToolContext): ToolItem {
  return {
    id: "line-height",
    late: true,
    group: "paragraph",
    section: "Paragraph",
    label: "Line height",
    icon: LineSpacing,
    active: flags.lineHeight !== null,
    listOnly: true,
    run: () => undefined,
    options: {
      label: "Line height",
      list: [null, ...LINE_HEIGHTS].map((height) => ({
        id: `line-${height ?? "default"}`,
        label: height ?? "Default",
        active: flags.lineHeight === height,
        run: () => setLineHeight(editor, height),
      })),
    },
  };
}

function listTools({ editor, flags }: ToolContext): ToolItem[] {
  const chain = () => editor.chain().focus();
  const base = { group: "lists", section: "Paragraph" } as const;
  const styles = (
    kind: "bulletList" | "orderedList",
    list: readonly { value: string; label: string; sample: string }[],
  ) =>
    list.map(({ value, label, sample }) => ({
      id: `${kind}-${value}`,
      label,
      sample,
      active: flags.list === kind && flags.listStyle === value,
      run: () => setListStyle(editor, kind, value),
    }));
  return [
    {
      ...base,
      id: "Bulleted list",
      label: "Bulleted list",
      icon: List,
      shortcut: "Mod+Shift+8",
      active: flags.list === "bulletList",
      run: () => chain().toggleBulletList().run(),
      options: {
        label: "Bullet styles",
        list: styles("bulletList", BULLET_STYLES),
      },
    },
    {
      ...base,
      id: "Numbered list",
      label: "Numbered list",
      icon: ListOrdered,
      shortcut: "Mod+Shift+7",
      active: flags.list === "orderedList",
      run: () => chain().toggleOrderedList().run(),
      options: {
        label: "Number styles",
        list: styles("orderedList", NUMBER_STYLES),
      },
    },
    {
      ...base,
      id: "Checklist",
      late: true,
      label: "Checklist",
      icon: ListChecks,
      shortcut: "Mod+Shift+9",
      active: flags.list === "taskList",
      run: () => chain().toggleTaskList().run(),
    },
    {
      ...base,
      id: "outdent",
      late: true,
      label: "Decrease indent",
      icon: IndentDecrease,
      shortcut: "Mod+[",
      disabled: !flags.canOutdent,
      run: () => moveIndent(editor, -1),
    },
    {
      ...base,
      id: "indent",
      late: true,
      label: "Increase indent",
      icon: IndentIncrease,
      shortcut: "Mod+]",
      disabled: !flags.canIndent,
      run: () => moveIndent(editor, 1),
    },
  ];
}

export const paragraphTools = (context: ToolContext): ToolItem[] => [
  alignTool(context),
  lineHeightTool(context),
  ...listTools(context),
];
