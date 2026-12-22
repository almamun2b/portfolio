import { Extension } from "@tiptap/core";
import { NodeSelection, Plugin } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

import { sideFor } from "@/lib/rich-text/media-size";

import {
  isSizable,
  mediaElement,
  mediaPosition,
  resizeMedia,
} from "./media-element";

const CORNERS = ["nw", "ne", "sw", "se"] as const;
const SMALLEST = 40;

/** A frame around the media with a grip on each corner. The number shows while dragging. */
function createFrame() {
  const frame = document.createElement("div");
  frame.className = "rte-size";
  frame.hidden = true;
  // The width and height fields in the block's menu do the same by keyboard.
  frame.setAttribute("aria-hidden", "true");
  for (const corner of CORNERS) {
    const grip = document.createElement("span");
    grip.dataset.corner = corner;
    grip.title = "Drag to resize";
    frame.append(grip);
  }
  const label = document.createElement("output");
  frame.append(label);
  return { frame, label };
}

/** How wide the media becomes: it is centred, so a side moves half of what the width does. */
function draggedWidth(
  corner: string,
  start: { x: number; y: number; width: number; height: number },
  event: PointerEvent,
) {
  const right = corner.endsWith("e") ? 1 : -1;
  const down = corner.startsWith("s") ? 1 : -1;
  const across = (event.clientX - start.x) * right * 2;
  const along = (event.clientY - start.y) * down * (start.width / start.height);
  return start.width + (Math.abs(across) > Math.abs(along) ? across : along);
}

function resizeView(view: EditorView) {
  const { frame, label } = createFrame();
  let pos: number | null = null;
  let media: HTMLElement | null = null;
  let dragging = false;

  const place = () => {
    const host = view.dom.parentElement;
    if (!media?.isConnected || !host) return;
    if (frame.parentElement !== host) host.append(frame);
    const box = media.getBoundingClientRect();
    const origin = host.getBoundingClientRect();
    frame.style.left = `${String(box.left - origin.left)}px`;
    frame.style.top = `${String(box.top - origin.top)}px`;
    frame.style.width = `${String(box.width)}px`;
    frame.style.height = `${String(box.height)}px`;
  };
  // A picture gets its size when it has loaded, and the page can change width.
  const observer = new ResizeObserver(place);

  const show = (next: number | null) => {
    const element = next === null ? null : mediaElement(view, next);
    const busy =
      next !== null && Boolean(view.state.doc.nodeAt(next)?.attrs.pending);
    pos = next;
    if (element !== media) {
      observer.disconnect();
      media = element;
      if (element) {
        observer.observe(element);
        observer.observe(view.dom);
      }
    }
    frame.hidden = !element || busy || !view.editable;
    place();
  };
  const selected = () => {
    const { selection } = view.state;
    return selection instanceof NodeSelection &&
      isSizable(selection.node.type.name)
      ? selection.from
      : null;
  };

  const follow = (event: MouseEvent) => {
    if (dragging) return;
    const figure =
      event.target instanceof Element ? event.target.closest("figure") : null;
    const under = figure && mediaPosition(view, figure);
    if ((under ?? selected()) !== pos) show(under ?? selected());
  };
  const leave = (event: MouseEvent) => {
    const to = event.relatedTarget;
    if (!dragging && !(to instanceof Node && frame.contains(to)))
      show(selected());
  };

  const press = (event: PointerEvent) => {
    const grip = event.target;
    if (!(grip instanceof HTMLElement) || !grip.dataset.corner) return;
    if (!media || pos === null || event.button !== 0) return;
    event.preventDefault();
    const corner = grip.dataset.corner;
    const element = media;
    const at = pos;
    const before = element.style.cssText;
    const { width, height } = element.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY, width, height };
    const most = element.parentElement?.clientWidth ?? width;
    let size: { width: number; height: number } | null = null;
    dragging = true;
    grip.setPointerCapture(event.pointerId);

    const move = (next: PointerEvent) => {
      const wide = Math.round(
        Math.min(most, Math.max(SMALLEST, draggedWidth(corner, start, next))),
      );
      size = { width: wide, height: sideFor("width", wide, width / height) };
      element.style.width = `${String(size.width)}px`;
      element.style.aspectRatio = `${String(size.width)} / ${String(size.height)}`;
      label.textContent = `${String(size.width)} × ${String(size.height)}`;
      place();
    };
    const stop = (save: boolean) => {
      dragging = false;
      label.textContent = "";
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", drop);
      grip.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape, true);
      if (save && size && size.width !== Math.round(width))
        view.dispatch(resizeMedia(view.state, view.state.tr, at, size));
      else element.style.cssText = before;
      show(at);
    };
    const drop = () => {
      stop(true);
    };
    const cancel = () => {
      stop(false);
    };
    const escape = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.stopPropagation();
      stop(false);
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", drop);
    grip.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape, true);
  };

  view.dom.addEventListener("mousemove", follow);
  view.dom.addEventListener("mouseleave", leave);
  frame.addEventListener("mouseleave", leave);
  frame.addEventListener("pointerdown", press);

  return {
    // An edit or a new selection can move, redraw or remove the block.
    update: () => {
      if (!dragging) show(selected());
    },
    destroy: () => {
      observer.disconnect();
      view.dom.removeEventListener("mousemove", follow);
      view.dom.removeEventListener("mouseleave", leave);
      frame.remove();
    },
  };
}

/** Resizes pictures and videos in the article by dragging a corner, always in proportion. */
export const MediaResize = Extension.create({
  name: "mediaResize",
  addProseMirrorPlugins: () => [new Plugin({ view: resizeView })],
});
