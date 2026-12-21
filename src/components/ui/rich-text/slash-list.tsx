"use client";

import { useImperativeHandle, useState, type Ref } from "react";

import { cn } from "cn";

import type { BlockCommand } from "./commands";

export interface SlashListHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

/** The "/" menu. The cursor stays in the text, so keys are handed to it by the suggestion plugin. */
export function SlashList({
  items,
  command,
  ref,
}: {
  items: BlockCommand[];
  command: (item: BlockCommand) => void;
  ref?: Ref<SlashListHandle>;
}) {
  const [state, setState] = useState({ items, active: 0 });
  // A new query starts from the top again.
  if (state.items !== items) setState({ items, active: 0 });
  const active = Math.min(state.active, Math.max(0, items.length - 1));
  const move = (step: number) => {
    setState({ items, active: (active + step + items.length) % items.length });
  };

  useImperativeHandle(ref, () => ({
    onKeyDown: (event) => {
      if (!items.length) return false;
      if (event.key === "ArrowDown") move(1);
      else if (event.key === "ArrowUp") move(-1);
      else if (event.key === "Enter") {
        const item = items[active];
        if (item) command(item);
      } else return false;
      return true;
    },
  }));

  return (
    <div
      role="listbox"
      aria-label="Insert block"
      className="max-h-72 w-56 overflow-y-auto rounded-xl border border-border-strong bg-popover p-1 shadow-card backdrop-blur-xl"
    >
      {items.length ? null : (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">No match</p>
      )}
      {items.map((item, i) => (
        <button
          key={item.title}
          type="button"
          role="option"
          aria-selected={i === active}
          ref={(node) => {
            if (i === active) node?.scrollIntoView({ block: "nearest" });
          }}
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={() => {
            command(item);
          }}
          className={cn(
            "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium hover:bg-muted",
            i === active && "bg-muted",
          )}
        >
          <item.icon
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          {item.title}
        </button>
      ))}
    </div>
  );
}
