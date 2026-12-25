import type { ChainedCommands, Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Columns2,
  type LucideIcon,
  PanelLeft,
  PanelTop,
  Rows2,
  TableCellsMerge,
  TableCellsSplit,
  Trash2,
} from "lucide-react";

import { ToolbarButton } from "./toolbar-button";

type Action = [
  icon: LucideIcon,
  label: string,
  run: (chain: ChainedCommands) => ChainedCommands,
];

const ADD: Action[] = [
  [BetweenHorizontalStart, "Add row above", (c) => c.addRowBefore()],
  [BetweenHorizontalEnd, "Add row below", (c) => c.addRowAfter()],
  [BetweenVerticalStart, "Add column before", (c) => c.addColumnBefore()],
  [BetweenVerticalEnd, "Add column after", (c) => c.addColumnAfter()],
];
const HEADERS: Action[] = [
  [PanelTop, "Header row", (c) => c.toggleHeaderRow()],
  [PanelLeft, "Header column", (c) => c.toggleHeaderColumn()],
];
const REMOVE: Action[] = [
  [Rows2, "Delete row", (c) => c.deleteRow()],
  [Columns2, "Delete column", (c) => c.deleteColumn()],
  [Trash2, "Delete table", (c) => c.deleteTable()],
];

/** Shown only while the cursor is in a table. */
export function TableButtons({ editor }: { editor: Editor }) {
  const { merge, split } = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      merge: e.can().mergeCells(),
      split: e.can().splitCell(),
    }),
  });
  const buttons = (actions: Action[]) =>
    actions.map(([icon, label, run]) => (
      <ToolbarButton
        key={label}
        icon={icon}
        label={label}
        onClick={() => run(editor.chain().focus()).run()}
      />
    ));
  return (
    <>
      {buttons(ADD)}
      <ToolbarButton
        icon={TableCellsMerge}
        label="Merge cells"
        disabled={!merge}
        title={merge ? "Merge cells" : "Merge cells: select two or more first"}
        onClick={() => editor.chain().focus().mergeCells().run()}
      />
      <ToolbarButton
        icon={TableCellsSplit}
        label="Split cell"
        disabled={!split}
        onClick={() => editor.chain().focus().splitCell().run()}
      />
      {buttons(HEADERS)}
      {buttons(REMOVE)}
    </>
  );
}
