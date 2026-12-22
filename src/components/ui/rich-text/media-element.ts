import type { Editor } from "@tiptap/core";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { NodeSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

const MEDIA = ["mediaImage", "mediaVideo", "videoEmbed", "audioFile"];

/** Pictures, videos and players: blocks that can be sized and aligned. */
export const isMedia = (type: string) => MEDIA.includes(type);

/** An audio player has a width only; the browser decides how tall it is. */
export const isAudio = (type: string) => type === "audioFile";

/** The picture, video or player drawn for the media block at `pos`. */
export function mediaElement(view: EditorView, pos: number) {
  const type = view.state.doc.nodeAt(pos)?.type.name;
  const figure = view.nodeDOM(pos);
  if (!type || !isMedia(type) || !(figure instanceof HTMLElement)) return null;
  return figure.querySelector<HTMLElement>("img, video, iframe, audio");
}

/** Where the media block drawn as `figure` starts. */
export function mediaPosition(
  view: EditorView,
  figure: Element,
): number | null {
  let found = null as number | null;
  view.state.doc.descendants((node, pos) => {
    if (found === null && isMedia(node.type.name))
      if (view.nodeDOM(pos) === figure) found = pos;
    return found === null;
  });
  return found;
}

/** Gives the block a size (or none, for its own) and keeps it selected. An audio player ignores the height. */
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

/** Whether width and height change together, in the size fields and when dragging. */
export function lockProportions(editor: Editor, locked: boolean) {
  const { storage, state, view } = editor;
  if (storage.mediaResize.locked === locked) return;
  storage.mediaResize.locked = locked;
  // An empty change, so everything that shows the lock looks again.
  view.dispatch(state.tr);
}
