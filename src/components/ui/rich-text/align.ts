import { Extension, type Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";

import { isMedia } from "./media-element";

export const SIDES = ["left", "center", "right"] as const;
export type AlignSide = (typeof SIDES)[number];
/** Text can also fill the line from edge to edge; a picture can't. */
export type TextSide = AlignSide | "justify";

export const selectedMedia = (editor: Editor) => {
  const { selection } = editor.state;
  return selection instanceof NodeSelection && isMedia(selection.node.type.name)
    ? selection.node
    : null;
};

/** The side of the block at the cursor. Media sits in the middle until it is given one. */
export function currentSide(editor: Editor): TextSide | null {
  const media = selectedMedia(editor);
  if (media) return (media.attrs.align as AlignSide | null) ?? "center";
  return (
    ([...SIDES, "justify"] as const).find((side) =>
      editor.isActive({ textAlign: side }),
    ) ?? null
  );
}

/** Aligns the text, pictures and players in the selection, as one step to undo. */
export function setAlign(editor: Editor, side: TextSide) {
  return editor
    .chain()
    .focus()
    .setTextAlign(side)
    .command(({ tr }) => {
      if (side === "justify") return true;
      const { from, to } = tr.selection;
      tr.doc.nodesBetween(from, to, (node, pos) => {
        if (isMedia(node.type.name))
          tr.setNodeAttribute(pos, "align", side === "center" ? null : side);
      });
      return true;
    })
    .run();
}

/** The text's own shortcuts (Ctrl+Shift+L, E and R) work on a selected picture or player too. */
export const MediaAlign = Extension.create({
  name: "mediaAlign",
  priority: 200,
  addKeyboardShortcuts() {
    const align = (side: AlignSide) => () =>
      selectedMedia(this.editor) ? setAlign(this.editor, side) : false;
    return {
      "Mod-Shift-l": align("left"),
      "Mod-Shift-e": align("center"),
      "Mod-Shift-r": align("right"),
    };
  },
});
