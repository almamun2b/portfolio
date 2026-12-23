"use client";

import { useState } from "react";
import { isLetter } from "./move-focus";

/** The next enabled row from `from`, wrapping round; -1 when there is none. */
export function nextEnabled(
  rows: { disabled?: boolean }[],
  from: number,
  step: 1 | -1,
): number {
  for (let i = 1; i <= rows.length; i++) {
    const index = (from + step * i + rows.length * (i + 1)) % rows.length;
    if (!rows[index]?.disabled) return index;
  }
  return -1;
}

/**
 * The highlighted row of a list whose focus stays on its trigger or input
 * (`aria-activedescendant`), and the keys that move it.
 */
export function useListbox<
  Row extends { value: string; label: string; disabled?: boolean },
>({
  rows,
  open,
  typeahead,
  onOpen,
  onPick,
}: {
  rows: Row[];
  open: boolean;
  /** Typing a letter jumps to an option (not when the trigger is a text field). */
  typeahead: boolean;
  onOpen: () => void;
  onPick: (row: Row) => void;
}) {
  const [wanted, setActive] = useState(-1);
  const active = wanted < rows.length ? wanted : rows.length - 1;

  const onKeyDown = (event: React.KeyboardEvent) => {
    const move = (to: number) => {
      event.preventDefault();
      setActive(to);
    };
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!open) {
        event.preventDefault();
        onOpen();
        return;
      }
      const down = event.key === "ArrowDown";
      move(nextEnabled(rows, active < 0 && !down ? 0 : active, down ? 1 : -1));
      return;
    }
    if (!open) {
      if (typeahead && isLetter(event)) onOpen();
      return;
    }
    if (typeahead && event.key === "Home") move(nextEnabled(rows, -1, 1));
    else if (typeahead && event.key === "End") move(nextEnabled(rows, 0, -1));
    else if (event.key === "Enter" || (typeahead && event.key === " ")) {
      const row = rows[active];
      event.preventDefault();
      if (row && !row.disabled) onPick(row);
    } else if (typeahead && isLetter(event)) {
      const letter = event.key.toLowerCase();
      const order = [...rows.keys()].map((i) => (active + 1 + i) % rows.length);
      const hit = order.find(
        (i) =>
          !rows[i]?.disabled && rows[i]?.label.toLowerCase().startsWith(letter),
      );
      if (hit !== undefined) move(hit);
    }
  };

  return { active, setActive, onKeyDown };
}
