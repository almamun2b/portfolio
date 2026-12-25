import { Extension, getStyleProperty, type Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";

import {
  dirOf,
  indentOf,
  lineHeightOf,
  MAX_INDENT,
  type TextDir,
} from "@/lib/rich-text/block-style";

const TEXT = ["paragraph", "heading", "lede"];
const DIRECTED = [
  ...TEXT,
  "blockquote",
  "bulletList",
  "orderedList",
  "taskList",
];

/** The item (of a list or a checklist) the cursor is in. */
const itemAt = ({ selection: { $from } }: EditorState) => {
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const { name } = $from.node(depth).type;
    if (name === "listItem" || name === "taskItem") return name;
  }
  return null;
};

/** Runs over every paragraph and heading the selection touches. */
function eachText(
  tr: Transaction,
  change: (node: Node, pos: number) => void,
): boolean {
  let found = false;
  const { from, to } = tr.selection;
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (!TEXT.includes(node.type.name)) return;
    found = true;
    change(node, pos);
  });
  return found;
}

export function setLineHeight(editor: Editor, height: string | null) {
  return editor
    .chain()
    .focus()
    .command(({ tr }) =>
      eachText(tr, (_node, pos) => {
        tr.setNodeAttribute(pos, "lineHeight", height);
      }),
    )
    .run();
}

/** Moves the selected list items or paragraphs one step in (1) or out (-1). */
export function moveIndent(editor: Editor, by: 1 | -1) {
  const item = itemAt(editor.state);
  const chain = editor.chain().focus();
  if (item)
    return (
      by === 1 ? chain.sinkListItem(item) : chain.liftListItem(item)
    ).run();
  return chain
    .command(({ tr }) => {
      let moved = false;
      eachText(tr, (node, pos) => {
        const now = indentOf(node.attrs.indent) ?? 0;
        const next = Math.min(MAX_INDENT, Math.max(0, now + by));
        if (next === now) return;
        tr.setNodeAttribute(pos, "indent", next || null);
        moved = true;
      });
      return moved;
    })
    .run();
}

/**
 * The reading direction of the selected blocks. It goes on the outermost block
 * that can carry it, so a whole list or quote turns with its markers.
 */
export function setDirection(editor: Editor, dir: TextDir) {
  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      const { from, to } = tr.selection;
      const set = (node: Node, pos: number, inside: boolean) => {
        const carries = !inside && DIRECTED.includes(node.type.name);
        if ("dir" in node.attrs)
          // Left to right is what the page does by itself.
          tr.setNodeAttribute(
            pos,
            "dir",
            carries && dir === "rtl" ? "rtl" : null,
          );
        node.forEach((child, offset) => {
          if (!child.isInline) set(child, pos + 1 + offset, inside || carries);
        });
      };
      tr.doc.forEach((node, pos) => {
        if (pos <= to && pos + node.nodeSize >= from) set(node, pos, false);
      });
      return true;
    })
    .run();
}

/** What the toolbar shows for the block at the cursor. */
export function blockFormat(state: EditorState) {
  const { $from } = state.selection;
  const { attrs } = $from.parent;
  let rtl = false;
  for (let depth = $from.depth; depth > 0; depth -= 1)
    if ($from.node(depth).attrs.dir === "rtl") rtl = true;
  const inItem = itemAt(state) !== null;
  const text = TEXT.includes($from.parent.type.name);
  const indent = indentOf(attrs.indent) ?? 0;
  return {
    lineHeight: lineHeightOf(attrs.lineHeight),
    rtl,
    canIndent: inItem || (text && indent < MAX_INDENT),
    canOutdent: inItem || indent > 0,
  };
}

export const BlockFormat = Extension.create({
  name: "blockFormat",
  // Backspace here goes before the one that joins blocks.
  priority: 1100,
  addGlobalAttributes: () => [
    {
      types: TEXT,
      attributes: {
        lineHeight: {
          default: null,
          parseHTML: (element) =>
            lineHeightOf(getStyleProperty(element, "line-height")),
          renderHTML: ({ lineHeight }) =>
            lineHeight ? { style: `line-height: ${String(lineHeight)}` } : {},
        },
        indent: {
          default: null,
          parseHTML: (element) => indentOf(element.getAttribute("data-indent")),
          renderHTML: ({ indent }) =>
            indent ? { "data-indent": String(indent) } : {},
        },
      },
    },
    {
      types: DIRECTED,
      attributes: {
        dir: {
          default: null,
          parseHTML: (element) => dirOf(element.getAttribute("dir")),
          renderHTML: ({ dir }) => (dir ? { dir: String(dir) } : {}),
        },
      },
    },
  ],
  addKeyboardShortcuts() {
    return {
      "Mod-]": () => {
        moveIndent(this.editor, 1);
        return true;
      },
      "Mod-[": () => {
        moveIndent(this.editor, -1);
        return true;
      },
      // At the start of a paragraph that was moved in, Backspace moves it out.
      Backspace: () => {
        const { selection } = this.editor.state;
        const { $from } = selection;
        if (
          !selection.empty ||
          $from.parentOffset !== 0 ||
          !indentOf($from.parent.attrs.indent)
        )
          return false;
        return moveIndent(this.editor, -1);
      },
    };
  },
});
