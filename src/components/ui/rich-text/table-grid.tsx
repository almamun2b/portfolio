"use client";

import type { Editor } from "@tiptap/core";
import { useState, type KeyboardEvent } from "react";
import { cn } from "cn";

import { usePopoverContext } from "@/components/ui/popover";

const COLS = 10;
const ROWS = 8;
const at = (row: number, col: number) => `${String(row)}-${String(col)}`;

/** Point at a square (or use the arrow keys) to choose how many rows and columns the new table gets. */
export function TableGrid({ editor }: { editor: Editor }) {
  const { setOpen } = usePopoverContext();
  const [size, setSize] = useState({ rows: 1, cols: 1 });
  const insert = (rows: number, cols: number) => {
    setOpen(false);
    requestAnimationFrame(() => {
      editor
        .chain()
        .focus()
        .insertTable({ rows, cols, withHeaderRow: rows > 1 })
        .run();
    });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = {
      ArrowRight: [0, 1],
      ArrowLeft: [0, -1],
      ArrowDown: [1, 0],
      ArrowUp: [-1, 0],
    }[event.key];
    if (!step) return;
    event.preventDefault();
    const rows = Math.min(ROWS, Math.max(1, size.rows + (step[0] ?? 0)));
    const cols = Math.min(COLS, Math.max(1, size.cols + (step[1] ?? 0)));
    setSize({ rows, cols });
    event.currentTarget
      .querySelector<HTMLElement>(`[data-cell="${at(rows, cols)}"]`)
      ?.focus();
  };
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label="Rows and columns"
        className="grid grid-cols-10 gap-1"
        onKeyDown={onKeyDown}
      >
        {Array.from({ length: ROWS * COLS }, (_, i) => {
          const row = Math.floor(i / COLS) + 1;
          const col = (i % COLS) + 1;
          const on = row <= size.rows && col <= size.cols;
          const last = row === size.rows && col === size.cols;
          return (
            <button
              key={i}
              type="button"
              tabIndex={last ? 0 : -1}
              data-cell={at(row, col)}
              data-autofocus={i === 0 ? "" : undefined}
              aria-label={`${String(row)} by ${String(col)}`}
              onPointerEnter={() => {
                setSize({ rows: row, cols: col });
              }}
              onClick={() => {
                insert(row, col);
              }}
              className={cn(
                "size-5 cursor-pointer rounded-[5px] border border-border-strong bg-card focus-visible:outline-2 focus-visible:outline-ring",
                on && "border-primary bg-primary/30",
              )}
            />
          );
        })}
      </div>
      <p
        aria-hidden="true"
        className="text-center text-xs text-muted-foreground tabular-nums"
      >
        {size.rows} {size.rows === 1 ? "row" : "rows"} × {size.cols}{" "}
        {size.cols === 1 ? "column" : "columns"}
      </p>
    </div>
  );
}
