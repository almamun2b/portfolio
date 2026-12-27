import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/** Where the last paste began; null once anything else has happened. */
const key = new PluginKey<number | null>("longPaste");

/** Above the first pasted line, so it is clear what it follows. In px. */
const ROOM = 24;

/** The part of the editor that scrolls. */
const scrollerOf = (view: EditorView) =>
  view.dom.closest<HTMLElement>(".rich-text");

/**
 * The editor follows the cursor, which is at the end of what was pasted. After
 * a whole article that is thousands of pixels away from where the author was
 * looking. So a paste taller than the window stays at its beginning; the
 * cursor is at its end as always, and typing goes on there.
 */
export const LongPaste = Extension.create({
  name: "longPaste",
  addProseMirrorPlugins: () => [
    new Plugin<number | null>({
      key,
      state: {
        init: () => null,
        apply: (tr, began, before) => {
          if (tr.getMeta("paste")) return before.selection.from;
          // What another extension adds to the paste belongs to it.
          return tr.getMeta("appendedTransaction") && began !== null
            ? tr.mapping.map(began, -1)
            : null;
        },
      },
      props: {
        handleScrollToSelection: (view) => {
          const began = key.getState(view.state) ?? null;
          const scroller = scrollerOf(view);
          if (began === null || !scroller) return false;
          const { top } = view.coordsAtPos(began);
          const { bottom } = view.coordsAtPos(view.state.selection.head);
          if (bottom - top <= scroller.clientHeight) return false;
          const box = scroller.getBoundingClientRect();
          if (top < box.top || top > box.bottom - ROOM)
            scroller.scrollTop += top - box.top - ROOM;
          return true;
        },
      },
    }),
  ],
});
