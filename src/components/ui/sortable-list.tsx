"use client";

import { cn } from "cn";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";
import { SortHandle } from "./_internal/sort-handle";
import { useSortable } from "./_internal/use-sortable";
import { IconButton } from "./button";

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
  const { container, message, move, rowState, handleProps } = useSortable<
    Item,
    HTMLUListElement
  >({ items, getLabel, disabled, onReorder });

  return (
    <div className={className}>
      <ul ref={container} aria-label={label} className="flex flex-col gap-2">
        {items.map((item, index) => {
          const { dragging, held, lands, style } = rowState(item, index);
          const name = getLabel(item);
          return (
            <li
              key={item.id}
              className={cn(
                "relative flex items-center gap-2 rounded-2xl border border-border-strong bg-card-solid p-2 text-sm",
                dragging && "z-10 border-primary shadow-lift",
                held && "border-primary bg-primary/10",
                lands === "after" &&
                  "after:absolute after:inset-x-2 after:-bottom-[5px] after:h-0.5 after:rounded-full after:bg-primary",
                lands === "before" &&
                  "before:absolute before:inset-x-2 before:-top-[5px] before:h-0.5 before:rounded-full before:bg-primary",
              )}
              style={style}
            >
              <SortHandle disabled={disabled} {...handleProps(item, index)} />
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
