"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { placeFloating, type Align, type Side } from "./floating";

/**
 * Keeps an open panel next to its anchor: on open, on scroll and resize, and
 * whenever the panel's own size changes. A ResizeObserver runs after layout
 * and before paint, so the panel never shows in the wrong place first.
 */
export function useFloatingPosition({
  anchorRef,
  panelRef,
  open,
  side = "bottom",
  align = "start",
  matchWidth = false,
}: {
  anchorRef: RefObject<HTMLElement | null>;
  panelRef: RefObject<HTMLElement | null>;
  open: boolean;
  side?: Side;
  align?: Align;
  /** Make the panel at least as wide as its anchor. */
  matchWidth?: boolean;
}) {
  useEffect(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!open || !anchor || !panel) return;

    // Once placed above or below it stays there while it fits, so a list that
    // shrinks as you search doesn't jump to the other side.
    let kept = side;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      if (matchWidth) panel.style.minWidth = `${String(rect.width)}px`;
      const at = placeFloating({
        anchor: rect,
        panel: { width: panel.offsetWidth, height: panel.offsetHeight },
        viewport: {
          width: document.documentElement.clientWidth,
          height: window.innerHeight,
        },
        side: kept,
        align,
      });
      kept = at.side;
      panel.style.left = `${String(at.left)}px`;
      panel.style.top = `${String(at.top)}px`;
      panel.dataset.side = at.side;
    };

    place();
    const observer = new ResizeObserver(place);
    observer.observe(panel);
    observer.observe(anchor);
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [anchorRef, panelRef, open, side, align, matchWidth]);
}

/**
 * Classes every floating panel shares: top layer, no UA centring, our
 * surface. It fades in from its button's side. `transition-none` matters: the duration utility
 * alone would also animate `left`, and the panel would glide in sideways to its place.
 */
export const floatingClass =
  "fixed inset-auto m-0 max-w-[calc(100vw-1rem)] rounded-2xl border border-border-strong bg-popover text-left text-popover-foreground shadow-card backdrop-blur-xl transition-none motion-safe:open:animate-in motion-safe:open:fade-in motion-safe:open:slide-in-from-top-1 motion-safe:open:data-[side=top]:slide-in-from-bottom-1 motion-safe:open:duration-150";

/**
 * A panel on the native Popover API (`popover="auto"`): the browser puts it in
 * the top layer, closes it on an outside press or Esc (the innermost one
 * first, and before a surrounding dialog), and toggles it from any button
 * carrying `popoverTarget`. React state follows the browser's toggle events.
 */
export function useNativePopover({
  open: controlled,
  onOpenChange,
  placeAt,
  ...placement
}: {
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  side?: Side;
  align?: Align;
  matchWidth?: boolean;
  /** Placed at this element instead of at the trigger. */
  placeAt?: RefObject<HTMLElement | null> | undefined;
}) {
  const [shown, setShown] = useState(false);
  const anchorRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // A controlled `open` drives the element; the toggle event confirms it.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || controlled === undefined) return;
    const isOpen = panel.matches(":popover-open");
    if (controlled && !isOpen) panel.showPopover();
    if (!controlled && isOpen) panel.hidePopover();
  }, [controlled]);

  useFloatingPosition({
    anchorRef: placeAt ?? anchorRef,
    panelRef,
    open: shown,
    ...placement,
  });

  return {
    open: shown,
    anchorRef,
    panelRef,
    show: () => {
      const panel = panelRef.current;
      if (panel && !panel.matches(":popover-open")) panel.showPopover();
    },
    hide: () => {
      const panel = panelRef.current;
      if (panel?.matches(":popover-open")) panel.hidePopover();
    },
    /** Runs before the panel shows, so its content is there for the first layout. */
    onBeforeToggle: (event: React.ToggleEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.newState === "open") setShown(true);
    },
    onToggle: (event: React.ToggleEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return;
      const next = event.newState === "open";
      setShown(next);
      onOpenChange?.(next);
    },
  };
}
