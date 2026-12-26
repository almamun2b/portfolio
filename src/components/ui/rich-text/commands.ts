import type { Editor, Range } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import {
  CheckSquare,
  SquareCode,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Info,
  List,
  ListOrdered,
  type LucideIcon,
  Minus,
  Pilcrow,
  Quote,
  Table,
  TextQuote,
} from "lucide-react";

import {
  MEDIA_NAMES,
  mediaCommands,
  type MediaSources,
} from "./media-commands";

export interface BlockCommand {
  title: string;
  /** Extra words the slash menu matches. */
  keywords: string;
  icon: LucideIcon;
  run: (editor: Editor, range?: Range) => void;
  /** Cannot be used here (media without a place to keep it). */
  disabled?: boolean;
}

/** Starts a command chain, first removing the typed "/…" if there is one. */
const at = (editor: Editor, range?: Range) => {
  const chain = editor.chain().focus();
  return range ? chain.deleteRange(range) : chain;
};

export function blockCommands(sources: MediaSources = {}): BlockCommand[] {
  const command = (
    title: string,
    keywords: string,
    icon: LucideIcon,
    run: BlockCommand["run"],
  ): BlockCommand => ({ title, keywords, icon, run });
  return [
    command("Text", "paragraph", Pilcrow, (e, r) =>
      at(e, r).setNode("paragraph").run(),
    ),
    command("Intro", "lede lead standfirst", TextQuote, (e, r) =>
      at(e, r).setNode("lede").run(),
    ),
    command("Title", "h1 main big", Heading1, (e, r) =>
      at(e, r).setNode("heading", { level: 1 }).run(),
    ),
    command("Heading", "h2 section", Heading2, (e, r) =>
      at(e, r).setNode("heading", { level: 2 }).run(),
    ),
    command("Subheading", "h3", Heading3, (e, r) =>
      at(e, r).setNode("heading", { level: 3 }).run(),
    ),
    command("Small heading", "h4", Heading4, (e, r) =>
      at(e, r).setNode("heading", { level: 4 }).run(),
    ),
    command("Bulleted list", "ul", List, (e, r) =>
      at(e, r).toggleBulletList().run(),
    ),
    command("Numbered list", "ol", ListOrdered, (e, r) =>
      at(e, r).toggleOrderedList().run(),
    ),
    command("Checklist", "task todo", CheckSquare, (e, r) =>
      at(e, r).toggleTaskList().run(),
    ),
    command("Quote", "blockquote", Quote, (e, r) =>
      at(e, r).toggleBlockquote().run(),
    ),
    command("Callout", "note tip info box", Info, (e, r) =>
      at(e, r).wrapIn("callout").run(),
    ),
    command("Code", "pre snippet", SquareCode, (e, r) =>
      at(e, r).toggleCodeBlock().run(),
    ),
    command("Table", "grid rows columns", Table, (e, r) =>
      at(e, r).insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(),
    ),
    command("Divider", "line rule separator", Minus, (e, r) =>
      at(e, r).setHorizontalRule().run(),
    ),
    ...MEDIA_NAMES.flatMap((name) => mediaCommands(name, sources)),
  ];
}

/** Swaps the top-level block holding the cursor with its neighbour: reordering without dragging. */
export function moveBlock(editor: Editor, direction: -1 | 1) {
  const { state, view } = editor;
  const { $from } = state.selection;
  const index = $from.index(0);
  const target = index + direction;
  if (target < 0 || target >= state.doc.childCount) return;
  const node = state.doc.child(index);
  const other = state.doc.child(target);
  const start = $from.posAtIndex(index, 0);
  const to = direction === -1 ? start - other.nodeSize : start + other.nodeSize;
  const offset = state.selection.from - start;
  const tr = state.tr.delete(start, start + node.nodeSize).insert(to, node);
  tr.setSelection(
    TextSelection.near(
      tr.doc.resolve(Math.min(to + offset, tr.doc.content.size)),
    ),
  );
  view.dispatch(tr.scrollIntoView());
  view.focus();
}
