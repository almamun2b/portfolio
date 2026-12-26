import { getStyleProperty, type Editor } from "@tiptap/core";
import { BulletList, OrderedList, TaskItem } from "@tiptap/extension-list";
import type { ResolvedPos } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";

import { listStyleOf, type ListKind } from "@/lib/rich-text/list-styles";

/** The style of a list, stored as CSS so the published page shows the same. */
const styleOfList = (kind: ListKind) => ({
  default: null,
  parseHTML: (element: HTMLElement) =>
    listStyleOf(
      kind,
      getStyleProperty(element, "list-style-type") ??
        element.getAttribute("type"),
    ),
  renderHTML: ({ type }: Record<string, unknown>) =>
    typeof type === "string" ? { style: `list-style-type: ${type}` } : {},
});

export const Bullets = BulletList.extend({
  addAttributes: () => ({ type: styleOfList("bulletList") }),
});

export const Numbers = OrderedList.extend({
  addAttributes() {
    return { ...this.parent?.(), type: styleOfList("orderedList") };
  },
  renderHTML: ({ HTMLAttributes: { start, ...rest } }) => [
    "ol",
    { ...rest, ...(start === 1 ? {} : { start: start as number }) },
    0,
  ],
});

export const Tasks = TaskItem.configure({ nested: true });

const LISTS = ["bulletList", "orderedList", "taskList"];

interface ListAt {
  pos: number;
  /** How many lists it lies in. */
  level: number;
  kind: string;
  type: string | null;
}

/** The innermost list around a position. */
function listAt($pos: ResolvedPos): ListAt | null {
  let found: ListAt | null = null;
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth);
    if (!LISTS.includes(node.type.name)) continue;
    if (found) found.level += 1;
    else
      found = {
        pos: $pos.before(depth),
        level: 0,
        kind: node.type.name,
        type: (node.attrs.type as string | null | undefined) ?? null,
      };
  }
  return found;
}

/** What the lists of each level look like when no style was chosen (globals.css). */
const PLAIN_BULLETS = ["disc", "circle", "square"] as const;

/** The kind and the style of the list the cursor is in. */
export function currentList(state: EditorState) {
  const list = listAt(state.selection.$from);
  if (!list) return { list: null, listStyle: null };
  const plain =
    list.kind === "bulletList"
      ? (PLAIN_BULLETS[Math.min(list.level, 2)] ?? "disc")
      : "decimal";
  return { list: list.kind, listStyle: list.type ?? plain };
}

/** Gives the innermost lists of the selection this style, making them first if there are none. */
export function setListStyle(editor: Editor, kind: ListKind, style: string) {
  const chain = editor.chain().focus();
  if (currentList(editor.state).list !== kind)
    if (kind === "bulletList") chain.toggleBulletList();
    else chain.toggleOrderedList();
  return chain
    .command(({ tr }) => {
      const { from, to } = tr.selection;
      tr.doc.nodesBetween(from, to, (node, pos) => {
        if (!node.isTextblock) return;
        const list = listAt(tr.doc.resolve(pos + 1));
        if (list?.kind === kind) tr.setNodeAttribute(list.pos, "type", style);
      });
      return true;
    })
    .run();
}
