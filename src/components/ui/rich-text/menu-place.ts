import type { Editor } from "@tiptap/core";
import { posToDOMRect } from "@tiptap/core";

/** Kept free between a menu and the edge of the text's window, in px. */
const EDGE = 8;
/** Below this a menu is no use, however little of the editor is in view. */
const LEAST_HEIGHT = 120;

/**
 * The window without what bars cover at its top and bottom: the page says how
 * much that is with its scroll padding. Full screen covers the bars.
 */
function uncovered(scroller: HTMLElement) {
  const { innerWidth: width, innerHeight } = window;
  const full = scroller.closest(":popover-open") !== null;
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(
    document.documentElement,
  );
  const top = full ? 0 : parseFloat(scrollPaddingTop) || 0;
  const bottom = full ? 0 : parseFloat(scrollPaddingBottom) || 0;
  return { x: 0, y: top, width, height: innerHeight - top - bottom };
}

/**
 * Where a menu goes: above what it belongs to, else below it, else `beside` it
 * when asked to, and over it when that fills the window (a big picture). It never leaves the part of the text
 * that is in view; one taller than that scrolls inside. It goes away with what
 * it belongs to.
 */
export const menuPlace = (
  scroller: HTMLElement,
  placement: "top" | "top-end" = "top",
  beside = false,
) => {
  const others: ("bottom" | "bottom-end" | "right" | "left")[] = beside
    ? ["bottom", "right", "left"]
    : [placement === "top" ? "bottom" : "bottom-end"];
  // Worked out each time a menu is placed: the page may have scrolled.
  const view = () => ({
    boundary: scroller,
    rootBoundary: uncovered(scroller),
  });
  const inside = () => ({ ...view(), padding: EDGE });
  return {
    placement,
    // The library adds its gap last, which would push a menu back out of the
    // window. `withGap` makes the gap part of what the menu keeps clear of.
    offset: false,
    flip: () => ({
      ...inside(),
      // Only whether it fits on that side; `shift` moves it along the side.
      crossAxis: false,
      fallbackPlacements: others,
      fallbackStrategy: "initialPlacement" as const,
    }),
    shift: () => ({ ...inside(), crossAxis: true }),
    size: () => ({
      ...inside(),
      apply: ({
        availableHeight,
        elements,
      }: {
        availableHeight: number;
        elements: { floating: HTMLElement };
      }) => {
        const height = Math.max(LEAST_HEIGHT, Math.floor(availableHeight));
        elements.floating.style.maxHeight = `${String(height)}px`;
      },
    }),
    hide: view,
    scrollTarget: scroller,
  };
};

/** A place on the page with some room above and below it, and `beside` it. */
export function withGap(rectOf: () => DOMRect, gap: number, beside = 0) {
  const getBoundingClientRect = () => {
    const { x, y, width, height } = rectOf();
    return new DOMRect(
      x - beside,
      y - gap,
      width + 2 * beside,
      height + 2 * gap,
    );
  };
  return { getBoundingClientRect };
}

/** Around the selected text, or the cursor. */
export const atSelection = (editor: Editor, gap: number) =>
  withGap(() => {
    const { from, to } = editor.state.selection;
    return posToDOMRect(editor.view, from, to);
  }, gap);
