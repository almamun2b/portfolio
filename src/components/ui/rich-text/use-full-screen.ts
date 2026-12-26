import { useLayoutEffect, type RefObject } from "react";

/**
 * Fills the window with the editor. It goes into the browser's top layer, as
 * a card around it would otherwise keep it inside itself. The element carries
 * `popover="manual"` only while this is on.
 */
export function useFullScreen(
  ref: RefObject<HTMLElement | null>,
  full: boolean,
) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!full || !element) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    element.showPopover();
    // Tab stays in the editor, or in a window opened on top of it.
    const keepIn = (event: FocusEvent) => {
      const to = event.target;
      if (
        to instanceof Element &&
        !element.contains(to) &&
        !to.closest("dialog[open]")
      )
        element.querySelector<HTMLElement>(".ProseMirror")?.focus();
    };
    document.addEventListener("focusin", keepIn);
    return () => {
      document.removeEventListener("focusin", keepIn);
      root.style.overflow = before;
      if (element.matches(":popover-open")) element.hidePopover();
    };
  }, [ref, full]);
}
