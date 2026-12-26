import { Extension, type Editor } from "@tiptap/core";
import type { Mark } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/** What was picked up; `block` goes on a paragraph only when all of it is selected. */
interface Paint {
  marks: readonly Mark[];
  block: Record<string, unknown>;
}

const key = new PluginKey<Paint | null>("formatPainter");
const PAINTING: Record<string, string> = { "data-painting": "" };
const BLOCK = ["textAlign", "lineHeight", "indent"];

export const isPainting = (editor: Editor) =>
  Boolean(key.getState(editor.state));

/** Picks up the style at the cursor; pressed again, it puts it down unused. */
export function togglePainter(editor: Editor) {
  const { state, view } = editor;
  const { $from, empty } = state.selection;
  const marks = empty ? $from.marks() : state.doc.nodeAt($from.pos)?.marks;
  const paint: Paint = {
    marks: (marks ?? []).filter((mark) => mark.type.name !== "link"),
    block: Object.fromEntries(
      BLOCK.map((name) => [name, $from.parent.attrs[name] ?? null]),
    ),
  };
  view.dispatch(state.tr.setMeta(key, isPainting(editor) ? "off" : paint));
  view.focus();
}

function applyPaint(view: EditorView) {
  const paint = key.getState(view.state);
  const { from, to, empty } = view.state.selection;
  if (!paint || empty) return;
  const { tr, schema } = view.state;
  for (const mark of Object.values(schema.marks))
    if (mark.name !== "link") tr.removeMark(from, to, mark);
  for (const mark of paint.marks) tr.addMark(from, to, mark);
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return;
    if (pos + 1 < from || pos + 1 + node.content.size > to) return;
    for (const [name, value] of Object.entries(paint.block))
      if (name in node.attrs) tr.setNodeAttribute(pos, name, value);
  });
  view.dispatch(tr.setMeta(key, "off"));
}

/**
 * Copies the look of one piece of text to the next one selected, by mouse or
 * with Shift and the arrow keys. Esc cancels.
 */
export const FormatPainter = Extension.create({
  name: "formatPainter",
  priority: 1000,
  addProseMirrorPlugins: () => [
    new Plugin<Paint | null>({
      key,
      state: {
        init: () => null,
        apply: (tr, value) => {
          const next = tr.getMeta(key) as Paint | "off" | undefined;
          return next === "off" ? null : (next ?? value);
        },
      },
      props: {
        attributes: (state) => (key.getState(state) ? PAINTING : {}),
        handleKeyDown: (view, event) => {
          if (event.key !== "Escape" || !key.getState(view.state)) return false;
          event.preventDefault();
          view.dispatch(view.state.tr.setMeta(key, "off"));
          return true;
        },
        handleDOMEvents: {
          mouseup: (view) => {
            // The browser's selection reaches the editor a moment later.
            setTimeout(() => {
              if (!view.isDestroyed) applyPaint(view);
            }, 20);
            return false;
          },
          keyup: (view, event) => {
            if (event.key === "Shift") applyPaint(view);
            return false;
          },
        },
      },
    }),
  ],
});
