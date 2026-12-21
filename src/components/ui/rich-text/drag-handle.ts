import { Extension } from "@tiptap/core";
import { NodeSelection, Plugin } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

const GRIP =
  '<svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor"><circle cx="3" cy="3" r="1.5"/><circle cx="9" cy="3" r="1.5"/><circle cx="3" cy="8" r="1.5"/><circle cx="9" cy="8" r="1.5"/><circle cx="3" cy="13" r="1.5"/><circle cx="9" cy="13" r="1.5"/></svg>';

interface Block {
  pos: number;
  dom: HTMLElement;
}

/** The top-level block level with the pointer. */
function blockAt(view: EditorView, y: number): Block | null {
  let found: Block | null = null;
  view.state.doc.forEach((_node, pos) => {
    const dom = view.nodeDOM(pos);
    if (found || !(dom instanceof HTMLElement)) return;
    const box = dom.getBoundingClientRect();
    if (y >= box.top && y <= box.bottom) found = { pos, dom };
  });
  return found;
}

/**
 * Hands the block to ProseMirror's own drag and drop, which moves it and draws the drop line. This is
 * for the mouse only; the toolbar's move buttons do the same from the keyboard.
 */
function startDrag(view: EditorView, block: Block, event: DragEvent) {
  if (!event.dataTransfer) return;
  view.dispatch(
    view.state.tr.setSelection(NodeSelection.create(view.state.doc, block.pos)),
  );
  const slice = view.state.selection.content();
  const { dom, text } = view.serializeForClipboard(slice);
  event.dataTransfer.clearData();
  event.dataTransfer.setData("text/html", dom.innerHTML);
  event.dataTransfer.setData("text/plain", text);
  event.dataTransfer.effectAllowed = "copyMove";
  event.dataTransfer.setDragImage(block.dom, 0, 0);
  view.dragging = { slice, move: true };
}

function createHandle() {
  const handle = document.createElement("div");
  handle.className = "rte-drag";
  handle.draggable = true;
  handle.hidden = true;
  handle.setAttribute("aria-hidden", "true");
  handle.title = "Drag to move this block";
  handle.innerHTML = GRIP;
  return handle;
}

function handleView(view: EditorView) {
  const handle = createHandle();
  let block: Block | null = null;
  const hide = () => (handle.hidden = true);

  const follow = (event: MouseEvent) => {
    block = view.editable ? blockAt(view, event.clientY) : null;
    // React moves the editor into place after it is created, so the parent is read here.
    const host = view.dom.parentElement;
    if (!block || !host) return hide();
    if (handle.parentElement !== host) host.append(handle);
    handle.hidden = false;
    handle.style.top = `${block.dom.getBoundingClientRect().top - host.getBoundingClientRect().top}px`;
  };
  // The handle lies over the editor's left padding; moving between the two keeps it.
  const leave = (event: MouseEvent) => {
    const to = event.relatedTarget;
    if (to !== handle && !(to instanceof Node && view.dom.contains(to))) hide();
  };
  view.dom.addEventListener("mousemove", follow);
  view.dom.addEventListener("mouseleave", leave);
  handle.addEventListener("mouseleave", leave);
  handle.addEventListener("dragstart", (event) => {
    if (block) startDrag(view, block, event);
  });
  handle.addEventListener("dragend", () => {
    view.dragging = null;
    hide();
  });

  return {
    update: (next: EditorView, previous: EditorView["state"]) => {
      // The positions are stale after an edit; the next mouse move finds the block again.
      if (!next.state.doc.eq(previous.doc)) hide();
    },
    destroy: () => {
      view.dom.removeEventListener("mousemove", follow);
      view.dom.removeEventListener("mouseleave", leave);
      handle.remove();
    },
  };
}

export const DragHandle = Extension.create({
  name: "dragHandle",
  addProseMirrorPlugins: () => [new Plugin({ view: handleView })],
});
