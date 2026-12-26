import { useLayoutEffect, useState, type RefObject } from "react";

import type { ToolItem } from "./toolbar-items";

/** Widths of the bar's parts in px, so the split needs no measuring of hidden copies. */
const BUTTON = 34; // 32px button + 2px gap
const SPLIT = 52; // the button, its 18px arrow and the gap
const LIST = 42; // one 40px button that opens a list + the gap
const DIVIDER = 11; // 1px line + 8px margin + 2px gap
// The 144px block select, its gap, and the divider that always follows it (9px line and margins + 2 gaps).
const BLOCK_SELECT = 155;
const BLOCK_SELECT_COMPACT = 123; // w-28 instead of w-36, and no font or font size
const FONT = 110; // the 108px font select + its gap
const FONT_SIZE = 70; // the 68px field + its gap
/** Below this the block select shrinks, so bold, italic, link and `+` still fit on a phone. */
const COMPACT_BELOW = 368;

export const isCompact = (width: number) => width > 0 && width < COMPACT_BELOW;
const PADDING = 12;
const GAP = 2;

/** The room inside the bar, kept current as the editor or the window is resized. */
export function useBarWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      setWidth(el.clientWidth - PADDING);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return width;
}

const widthOf = (tool: ToolItem) =>
  tool.listOnly ? LIST : tool.options || tool.panel ? SPLIT : BUTTON;

/**
 * One row only: pinned tools always stay, the others are taken in order while they fit (those
 * marked `late` after the rest), and the `+` button is
 * always the last. Everything else (the tools that did not fit, and the menu-only ones) goes into the menu.
 */
export function splitTools(tools: ToolItem[], width: number) {
  const compact = isCompact(width);
  // A phone has no room for the tools at the right end.
  const end = compact ? [] : tools.filter((t) => t.end);
  const inBar = tools.filter((t) => !t.menuOnly && !t.end);
  // The block select and the + button, plus room kept for every pinned tool so the tools before them cannot take it.
  const pinned = inBar.filter((t) => t.pinned);
  const room = (list: ToolItem[], dividers: number) =>
    list.reduce((sum, tool) => sum + widthOf(tool), dividers * DIVIDER);
  let used =
    (compact ? BLOCK_SELECT_COMPACT : BLOCK_SELECT + FONT + FONT_SIZE) +
    BUTTON +
    room(pinned, new Set(pinned.map((t) => t.group)).size) +
    room(end, end.length ? 1 : 0);
  // The divider in front of the first group is part of the block select.
  const groups = new Set([inBar[0], ...pinned].map((tool) => tool?.group));
  const chosen = new Set(pinned);
  for (const tool of [
    ...inBar.filter((t) => !t.pinned && !t.late),
    ...inBar.filter((t) => !t.pinned && t.late),
  ]) {
    const cost = widthOf(tool) + (groups.has(tool.group) ? 0 : DIVIDER);
    if (used + cost - GAP > width) break; // the last button has no trailing gap
    chosen.add(tool);
    groups.add(tool.group);
    used += cost;
  }
  const shown = inBar.filter((tool) => chosen.has(tool));
  const hidden = tools.filter((t) => !shown.includes(t) && !end.includes(t));
  return { shown, end, hidden };
}
