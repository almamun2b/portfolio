import { Extension } from "@tiptap/core";
import { NodeSelection, Plugin } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

import { AUDIO_MIN, MEDIA_MAX, sideFor } from "@/lib/rich-text/media-size";

import { isBusy } from "./nodes";
import {
  isAudio,
  isMedia,
  mediaElement,
  mediaPosition,
  resizeMedia,
} from "./media-element";

/** Corners first, so they stay on top of the sides of a small picture. */
const GRIPS = ["n", "e", "s", "w", "nw", "ne", "sw", "se"] as const;
const SMALLEST = 40;

declare module "@tiptap/core" {
  interface Storage {
    mediaResize: {
      /** Width and height change together. The size fields and the grips share it. */
      locked: boolean;
    };
  }
}

/** A frame around the media with a grip on each corner and side. The number shows while dragging. */
function createFrame() {
  const frame = document.createElement("div");
  frame.className = "rte-size";
  frame.hidden = true;
  // The width and height fields in the block's menu do the same by keyboard.
  frame.setAttribute("aria-hidden", "true");
  for (const side of GRIPS) {
    const grip = document.createElement("span");
    grip.dataset.grip = side;
    grip.title = "Drag to resize";
    frame.append(grip);
  }
  const label = document.createElement("output");
  frame.append(label);
  return { frame, label };
}

interface Size {
  width: number;
  height: number;
}

/**
 * The size a drag gives. A side grip changes its own dimension and, while the proportions are `locked`, the other
 * one with it; a corner changes both. Media in the middle grows on both sides, so there the width changes twice as
 * much as the pointer moved.
 */
export function draggedSize(
  grip: string,
  start: Size,
  moved: { x: number; y: number },
  {
    locked,
    centred,
    most,
  }: { locked: boolean; centred: boolean; most: number },
): Size {
  const across = grip.includes("e") ? 1 : grip.includes("w") ? -1 : 0;
  const down = grip.includes("s") ? 1 : grip.includes("n") ? -1 : 0;
  const dx = moved.x * across * (centred ? 2 : 1);
  const dy = moved.y * down;
  const within = (value: number, max: number) =>
    Math.round(Math.min(max, Math.max(SMALLEST, value)));
  if (!locked)
    return {
      width: within(start.width + dx, most),
      height: within(start.height + dy, MEDIA_MAX),
    };
  const ratio = start.width / start.height;
  const along = dy * ratio;
  const width = within(
    start.width + (Math.abs(dx) > Math.abs(along) ? dx : along),
    most,
  );
  return { width, height: sideFor("width", width, ratio) };
}

function resizeView(view: EditorView, isLocked: () => boolean) {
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
    // On something small the side grips would cover the corners.
    frame.dataset.narrow = String(box.width < 72);
    frame.dataset.low = String(box.height < 72);
  };
  // A picture gets its size when it has loaded, and the page can change width.
  const observer = new ResizeObserver(place);

  const show = (next: number | null) => {
    const element = next === null ? null : mediaElement(view, next);
    const busy =
      next !== null && isBusy(view.state.doc.nodeAt(next)?.attrs ?? {});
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
    frame.dataset.audio = String(element?.tagName === "AUDIO");
    place();
  };
  const selected = () => {
    const { selection } = view.state;
    return selection instanceof NodeSelection &&
      isMedia(selection.node.type.name)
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
    if (!(grip instanceof HTMLElement) || !grip.dataset.grip) return;
    if (!media || pos === null || event.button !== 0) return;
    event.preventDefault();
    const side = grip.dataset.grip;
    const element = media;
    const at = pos;
    const node = view.state.doc.nodeAt(at);
    const audio = isAudio(node?.type.name ?? "");
    const before = element.style.cssText;
    const { width, height } = element.getBoundingClientRect();
    const how = {
      // The lock belongs to the block whose menu shows it.
      locked: !audio && (at !== selected() || isLocked()),
      centred: !node?.attrs.align,
      most: element.parentElement?.clientWidth ?? width,
    };
    let size: Size | null = null;
    dragging = true;
    grip.setPointerCapture(event.pointerId);

    const move = (next: PointerEvent) => {
      size = draggedSize(
        side,
        { width, height },
        { x: next.clientX - event.clientX, y: next.clientY - event.clientY },
        how,
      );
      if (audio) size.width = Math.max(AUDIO_MIN, size.width);
      element.style.width = `${String(size.width)}px`;
      if (!audio)
        element.style.aspectRatio = `${String(size.width)} / ${String(size.height)}`;
      label.textContent = audio
        ? `${String(size.width)} px`
        : `${String(size.width)} × ${String(size.height)}`;
      place();
    };
    const stop = (save: boolean) => {
      dragging = false;
      label.textContent = "";
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", drop);
      grip.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape, true);
      const changed =
        size !== null &&
        (size.width !== Math.round(width) ||
          size.height !== Math.round(height));
      if (save && size && changed)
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

/** Resizes pictures, videos and players in the article by dragging a corner or a side. */
export const MediaResize = Extension.create({
  name: "mediaResize",
  addStorage: () => ({ locked: true }),
  addProseMirrorPlugins() {
    const { storage } = this;
    return [
      new Plugin({ view: (view) => resizeView(view, () => storage.locked) }),
    ];
  },
});
