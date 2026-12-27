import { Extension } from "@tiptap/core";
import { Plugin, Selection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/** Puts the cursor in the text nearest to the pointer, without a scroll. */
function comeTo(view: EditorView, event: MouseEvent) {
  const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
  if (!at) return;
  const { doc, tr } = view.state;
  const place = doc.resolve(at.pos);
  const text =
    Selection.findFrom(place, 1, true) ?? Selection.findFrom(place, -1, true);
  if (!text) return;
  view.dispatch(tr.setSelection(text));
  view.focus();
}

/**
 * The click that brings the focus into the text. The browser gives a text that
 * gets the focus its old cursor back and scrolls to it: after a long paste, a
 * click on the first picture went to the end of the article. So the cursor
 * comes to the pointer first. That also lets go of a picture that is still the
 * selected block: a click on it would be no change to the editor, and the
 * browser would move the cursor into the nearest text instead.
 */
export const FirstClick = Extension.create({
  name: "firstClick",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        handleDOMEvents: {
          mousedown: (view, event) => {
            if (view.hasFocus() || event.button !== 0 || event.shiftKey)
              return false;
            // A field of the menu saves what was typed when it is left.
            const field = view.dom.ownerDocument.activeElement;
            if (field instanceof HTMLElement) field.blur();
            comeTo(view, event);
            return false;
          },
        },
      },
    }),
  ],
});
