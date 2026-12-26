"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { moveItem } from "@/lib/reorder";

interface Drag {
  id: string;
  from: number;
  /** Where it would land. */
  to: number;
  /** How far the row has moved. */
  offset: number;
  height: number;
}

const EDGE = 80;
const PAGE_TOP = 64;

/**
 * Putting rows in order with a mouse, a finger (pointer events, so touch
 * works) or the keyboard: Space picks a row up, the arrows move it, Space
 * drops it, Escape puts it back. The rows are the children of `container`.
 *
 * `onReorder` gets every step. A caller that saves passes `onDrop` too, which
 * gets only the final order, and `onCancel` for a move that was given up
 * (Escape, or leaving a row that is still picked up).
 */
export function useSortable<
  Item extends { id: string },
  Container extends HTMLElement,
>({
  items,
  getLabel,
  disabled = false,
  onReorder,
  onDrop,
  onCancel,
  getScroller,
}: {
  items: Item[];
  getLabel: (item: Item) => string;
  disabled?: boolean;
  onReorder: (items: Item[]) => void;
  onDrop?: (items: Item[]) => void;
  onCancel?: () => void;
  /** The box the rows are in. It scrolls when a row is dragged near its edge if it can, else the window does. */
  getScroller?: (container: Container) => HTMLElement | null | undefined;
}) {
  const container = useRef<Container>(null);
  // Where the pointer is and was, how far the row may go, and the middle of
  // each row in the page or box, as it was before any row moved.
  const pointer = useRef({
    y: 0,
    from: 0,
    start: 0,
    min: 0,
    max: 0,
    middles: [] as number[],
  });
  const frame = useRef(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  // Keyboard: the row picked up, and the order to go back to on Escape.
  const [held, setHeld] = useState<{ id: string; before: Item[] } | null>(null);
  const [message, setMessage] = useState("");

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  const step = (from: number, to: number) => {
    const item = items[from];
    if (!item || to < 0 || to >= items.length || from === to) return null;
    const next = moveItem(items, from, to);
    onReorder(next);
    setMessage(
      `${getLabel(item)} moved to position ${String(to + 1)} of ${String(items.length)}.`,
    );
    return next;
  };

  /** A finished move: by pointer, button or menu. */
  const move = (from: number, to: number) => {
    const next = step(from, to);
    if (next) onDrop?.(next);
  };

  const box = () =>
    container.current ? (getScroller?.(container.current) ?? null) : null;
  const scrollBox = () => {
    const around = box();
    return around && around.scrollHeight > around.clientHeight ? around : null;
  };
  const scrolled = () => scrollBox()?.scrollTop ?? window.scrollY;

  const follow = (from: number) => {
    const { y, start, min, max, middles } = pointer.current;
    const at = y + scrolled();
    const offset = at - start;
    // The rows above the pointer, by the middle of each.
    const to = middles.filter(
      (middle, index) => index !== from && at > middle,
    ).length;
    setDrag(
      (now) =>
        now && { ...now, to, offset: Math.min(Math.max(offset, min), max) },
    );
  };

  /** Keeps the box, or else the page, scrolling while the pointer rests near its top or bottom. */
  const watchEdges = (from: number) => {
    frame.current = requestAnimationFrame(() => {
      const around = scrollBox();
      const { y, from: startY } = pointer.current;
      const rect = around?.getBoundingClientRect() ?? {
        // Below a top bar that stays in place.
        top: PAGE_TOP,
        bottom: window.innerHeight,
        height: window.innerHeight,
      };
      const edge = Math.min(EDGE, rect.height / 4);
      const before = scrolled();
      // Only towards an edge: picking up the last row doesn't scroll.
      const by =
        y < rect.top + edge && y < startY
          ? -8
          : y > rect.bottom - edge && y > startY
            ? 8
            : 0;
      // At once: the page may have smooth scrolling.
      if (by) (around ?? window).scrollBy({ top: by, behavior: "instant" });
      if (scrolled() !== before) follow(from);
      watchEdges(from);
    });
  };

  const stop = () => {
    cancelAnimationFrame(frame.current);
    setDrag(null);
  };

  const onPointerDown = (
    event: PointerEvent<HTMLButtonElement>,
    id: string,
    from: number,
  ) => {
    // A row still picked up by keyboard has a move nobody has saved yet.
    if (disabled || event.button !== 0 || (held && onDrop)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const around = box();
    const y = event.clientY;
    const top = scrolled();
    const all = [...(container.current?.children ?? [])].map((row) =>
      row.getBoundingClientRect(),
    );
    const own = all[from];
    pointer.current = {
      y,
      from: y,
      start: y + top,
      // In a box the row stays among the others, or the box would grow.
      min: around && own ? (all[0]?.top ?? 0) - own.top : -Infinity,
      max: around && own ? (all.at(-1)?.bottom ?? 0) - own.bottom : Infinity,
      middles: all.map((rect) => rect.top + rect.height / 2 + top),
    };
    setDrag({ id, from, to: from, offset: 0, height: own?.height ?? 0 });
    watchEdges(from);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    pointer.current.y = event.clientY;
    follow(drag.from);
  };

  const cancelHeld = (before: Item[]) => {
    if (onCancel) onCancel();
    else onReorder(before);
    setHeld(null);
    setMessage("Move cancelled.");
  };

  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    item: Item,
    index: number,
  ) => {
    if (disabled) return;
    const holding = held?.id === item.id;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (holding) onDrop?.(items);
      setHeld(holding ? null : { id: item.id, before: items });
      setMessage(
        holding
          ? `${getLabel(item)} dropped at position ${String(index + 1)}.`
          : `${getLabel(item)} picked up. Use the arrow keys to move, Space to drop, Escape to cancel.`,
      );
    } else if (event.key === "Escape" && drag) {
      event.preventDefault();
      stop();
    } else if (holding && event.key === "Escape") {
      event.preventDefault();
      cancelHeld(held.before);
    } else if (
      holding &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault();
      step(index, index + (event.key === "ArrowUp" ? -1 : 1));
    }
  };

  return {
    container,
    /** Announce it in a `role="status"` element. */
    message,
    move,
    /** How the row at `index` looks now. */
    rowState: (item: Item, index: number) => {
      const dragging = drag?.id === item.id;
      const above = drag && index < drag.from && index >= drag.to;
      const below = drag && index > drag.from && index <= drag.to;
      const lands =
        drag && drag.to !== drag.from && drag.to === index && !dragging;
      return {
        dragging,
        held: held?.id === item.id,
        /** The side of this row where the dragged one would land. */
        lands: lands ? (drag.to > drag.from ? "after" : "before") : null,
        /** While a row is dragged: how far this one steps aside to leave a gap. */
        aside:
          drag && !dragging
            ? above
              ? drag.height
              : below
                ? -drag.height
                : 0
            : null,
        style: dragging
          ? { transform: `translateY(${String(drag.offset)}px)` }
          : undefined,
      } as const;
    },
    /** Props for the button that drags the row at `index`. */
    handleProps: (item: Item, index: number) => ({
      "aria-label": `Reorder ${getLabel(item)}`,
      "aria-pressed": held?.id === item.id,
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        onPointerDown(event, item.id, index);
      },
      onPointerMove,
      onPointerUp: () => {
        if (drag) move(drag.from, drag.to);
        stop();
      },
      onPointerCancel: stop,
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown(event, item, index);
      },
      onBlur: () => {
        if (held?.id !== item.id) return;
        if (onCancel) cancelHeld(held.before);
        else setHeld(null);
      },
    }),
  };
}
