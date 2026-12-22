"use client";

import { cn } from "cn";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { moveItem } from "@/lib/reorder";
import { IconButton } from "./button";

interface Drag {
  id: string;
  from: number;
  /** Where it would land. */
  to: number;
  /** How far the pointer has moved. */
  offset: number;
}

const EDGE = 80;

/**
 * List that can be put in order four ways: drag the handle with a mouse or a
 * finger (pointer events, so touch works), the arrow keys on a handle picked
 * up with Space, or the up and down buttons. A line shows where the row will
 * land, and every move is announced.
 */
export function SortableList<Item extends { id: string }>({
  label,
  items,
  onReorder,
  getLabel,
  children,
  disabled = false,
  className,
}: {
  label: string;
  items: Item[];
  onReorder: (items: Item[]) => void;
  getLabel: (item: Item) => string;
  children: (item: Item) => ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const list = useRef<HTMLUListElement>(null);
  const start = useRef(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  // Keyboard: the row picked up, and the order to go back to on Escape.
  const [held, setHeld] = useState<{ id: string; before: Item[] } | null>(null);
  const [message, setMessage] = useState("");

  const move = (from: number, to: number) => {
    const item = items[from];
    if (!item || to < 0 || to >= items.length || from === to) return;
    onReorder(moveItem(items, from, to));
    setMessage(
      `${getLabel(item)} moved to position ${String(to + 1)} of ${String(items.length)}.`,
    );
  };

  /** The position under the pointer, by the middle of each row. */
  const landing = (y: number, from: number) => {
    const rows = [...(list.current?.children ?? [])];
    const above = rows.filter((row, index) => {
      const rect = row.getBoundingClientRect();
      return index !== from && y > rect.top + rect.height / 2;
    });
    return above.length;
  };

  const onPointerDown =
    (id: string, from: number) => (event: PointerEvent<HTMLButtonElement>) => {
      if (disabled || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = event.pageY;
      setDrag({ id, from, to: from, offset: 0 });
    };
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    // Near the top or bottom of the window the page follows along.
    if (event.clientY < EDGE) window.scrollBy(0, -12);
    else if (event.clientY > window.innerHeight - EDGE) window.scrollBy(0, 12);
    setDrag({
      ...drag,
      offset: event.pageY - start.current,
      to: landing(event.clientY, drag.from),
    });
  };
  const drop = () => {
    if (drag) move(drag.from, drag.to);
    setDrag(null);
  };

  const onKeyDown =
    (item: Item, index: number) =>
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      const holding = held?.id === item.id;
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        setHeld(holding ? null : { id: item.id, before: items });
        setMessage(
          holding
            ? `${getLabel(item)} dropped at position ${String(index + 1)}.`
            : `${getLabel(item)} picked up. Use the arrow keys to move, Space to drop, Escape to cancel.`,
        );
      } else if (event.key === "Escape" && drag) {
        event.preventDefault();
        setDrag(null);
      } else if (holding && event.key === "Escape") {
        event.preventDefault();
        onReorder(held.before);
        setHeld(null);
        setMessage("Move cancelled.");
      } else if (
        holding &&
        (event.key === "ArrowUp" || event.key === "ArrowDown")
      ) {
        event.preventDefault();
        move(index, index + (event.key === "ArrowUp" ? -1 : 1));
      }
    };

  return (
    <div className={className}>
      <ul ref={list} aria-label={label} className="flex flex-col gap-2">
        {items.map((item, index) => {
          const dragging = drag?.id === item.id;
          const lands =
            drag && drag.to !== drag.from && drag.to === index && !dragging;
          const name = getLabel(item);
          return (
            <li
              key={item.id}
              className={cn(
                "relative flex items-center gap-2 rounded-2xl border border-border-strong bg-card-solid p-2 text-sm",
                dragging && "z-10 border-primary shadow-lift",
                held?.id === item.id && "border-primary bg-primary/10",
                lands &&
                  (drag.to > drag.from
                    ? "after:absolute after:inset-x-2 after:-bottom-[5px] after:h-0.5 after:rounded-full after:bg-primary"
                    : "before:absolute before:inset-x-2 before:-top-[5px] before:h-0.5 before:rounded-full before:bg-primary"),
              )}
              style={
                dragging
                  ? { transform: `translateY(${String(drag.offset)}px)` }
                  : undefined
              }
            >
              <button
                type="button"
                disabled={disabled}
                aria-label={`Reorder ${name}`}
                aria-pressed={held?.id === item.id}
                onPointerDown={onPointerDown(item.id, index)}
                onPointerMove={onPointerMove}
                onPointerUp={drop}
                onPointerCancel={() => {
                  setDrag(null);
                }}
                onKeyDown={onKeyDown(item, index)}
                onBlur={() => {
                  if (held?.id === item.id) setHeld(null);
                }}
                className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-45"
              >
                <GripVertical aria-hidden="true" className="size-4" />
              </button>
              <div className="min-w-0 flex-1">{children(item)}</div>
              <div className="flex shrink-0">
                <IconButton
                  size="icon-sm"
                  label={`Move ${name} up`}
                  disabled={disabled || index === 0}
                  onClick={() => {
                    move(index, index - 1);
                  }}
                >
                  <ArrowUp aria-hidden="true" />
                </IconButton>
                <IconButton
                  size="icon-sm"
                  label={`Move ${name} down`}
                  disabled={disabled || index === items.length - 1}
                  onClick={() => {
                    move(index, index + 1);
                  }}
                >
                  <ArrowDown aria-hidden="true" />
                </IconButton>
              </div>
            </li>
          );
        })}
      </ul>
      <p role="status" className="sr-only">
        {message}
      </p>
    </div>
  );
}
