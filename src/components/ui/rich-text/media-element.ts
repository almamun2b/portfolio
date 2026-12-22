import type { EditorState, Transaction } from "@tiptap/pm/state";
import { NodeSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

const SIZABLE = ["mediaImage", "mediaVideo", "videoEmbed"];

export const isSizable = (type: string) => SIZABLE.includes(type);

/** The picture, video or player drawn for the media block at `pos`. */
export function mediaElement(view: EditorView, pos: number) {
  const type = view.state.doc.nodeAt(pos)?.type.name;
  const figure = view.nodeDOM(pos);
  if (!type || !isSizable(type) || !(figure instanceof HTMLElement))
    return null;
  return figure.querySelector<HTMLElement>("img, video, iframe");
}

/** Where the media block drawn as `figure` starts. */
export function mediaPosition(
  view: EditorView,
  figure: Element,
): number | null {
  let found = null as number | null;
  view.state.doc.descendants((node, pos) => {
    if (found === null && isSizable(node.type.name))
      if (view.nodeDOM(pos) === figure) found = pos;
    return found === null;
  });
  return found;
}

/** Gives the block a size (or none, for its own) and keeps it selected. */
export function resizeMedia(
  state: EditorState,
  tr: Transaction,
  pos: number,
  size: { width: number; height: number } | null,
) {
  const node = state.doc.nodeAt(pos);
  if (!node) return tr;
  tr.setNodeMarkup(pos, undefined, {
    ...node.attrs,
    width: size?.width ?? null,
    height: size?.height ?? null,
  });
  return tr.setSelection(NodeSelection.create(tr.doc, pos));
}
