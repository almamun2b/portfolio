import { Extension } from "@tiptap/core";
import { NodeSelection, Plugin, Selection } from "@tiptap/pm/state";

import { isMedia } from "./media-element";

/**
 * A picture can be the selected block while the focus is elsewhere: the post
 * starts with it, or the author was typing in its menu. A click on it is then
 * no change to the editor, and the browser moves the cursor into the nearest
 * text instead. So the block is let go first, and the click selects it.
 */
export const MediaClick = Extension.create({
  name: "mediaClick",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        handleDOMEvents: {
          mousedown: (view) => {
            const { selection, doc, tr } = view.state;
            if (
              view.hasFocus() ||
              !(selection instanceof NodeSelection) ||
              !isMedia(selection.node.type.name)
            )
              return false;
            const text =
              Selection.findFrom(doc.resolve(selection.to), 1, true) ??
              Selection.findFrom(doc.resolve(selection.from), -1, true);
            if (!text) return false;
            // A field of the menu saves what was typed when it is left.
            const field = view.dom.ownerDocument.activeElement;
            if (field instanceof HTMLElement) field.blur();
            view.dispatch(tr.setSelection(text));
            return false;
          },
        },
      },
    }),
  ],
});
