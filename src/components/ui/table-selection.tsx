"use client";

import { cn } from "cn";
import { Eraser } from "lucide-react";
import { createContext, use, useRef, useState, type ReactNode } from "react";
import { Checkbox } from "./checkbox";
import { IconButton } from "./button";

// Row selection for the server-rendered <DataTable>. Only the checkboxes and
// the action bar are client code; the table itself stays on the server.
// Selection covers the rows on this page: it can't reach rows nobody has seen.

interface Selection {
  ids: string[];
  selected: string[];
  setSelected: (ids: string[]) => void;
  toggle: (id: string, extend: boolean) => void;
}

const SelectionContext = createContext<Selection | null>(null);

export function useTableSelection() {
  const context = use(SelectionContext);
  if (!context)
    throw new Error("Table selection must be used inside <TableSelection>");
  return context;
}

/** `ids`: the selectable rows on this page, in order. */
export function TableSelection({
  ids,
  children,
}: {
  ids: string[];
  children: ReactNode;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  const last = useRef<string | null>(null);
  // Rows that left the page (filtered, deleted) leave the selection with it.
  const selected = ids.filter((id) => chosen.includes(id));
  const toggle = (id: string, extend: boolean) => {
    const on = !selected.includes(id);
    const anchor = last.current === null ? -1 : ids.indexOf(last.current);
    const here = ids.indexOf(id);
    // Shift takes every row since the last press along.
    const touched =
      extend && anchor >= 0
        ? ids.slice(Math.min(anchor, here), Math.max(anchor, here) + 1)
        : [id];
    last.current = id;
    setChosen(
      on
        ? [...new Set([...selected, ...touched])]
        : selected.filter((other) => !touched.includes(other)),
    );
  };
  return (
    <SelectionContext value={{ ids, selected, setSelected: setChosen, toggle }}>
      {children}
    </SelectionContext>
  );
}

/** Header checkbox: all, some (a dash) or none of the rows on this page. `children`: a label to show beside it. */
export function SelectAllRows({ children }: { children?: ReactNode }) {
  const { ids, selected, setSelected } = useTableSelection();
  const all = ids.length > 0 && selected.length === ids.length;
  return (
    <Checkbox
      aria-label={children ? undefined : "Select all rows on this page"}
      disabled={ids.length === 0}
      checked={all}
      indeterminate={selected.length > 0 && !all}
      onChange={() => {
        setSelected(all ? [] : ids);
      }}
    >
      {children}
    </Checkbox>
  );
}

export function SelectRow({
  id,
  label,
  solid = false,
}: {
  id: string;
  label: string;
  /** On a picture: filled, so it shows on any colour. */
  solid?: boolean;
}) {
  const { selected, toggle } = useTableSelection();
  const shift = useRef(false);
  return (
    <Checkbox
      data-select-row=""
      className={solid ? "rounded-[0.35em] bg-card-solid" : undefined}
      aria-label={`Select ${label}`}
      checked={selected.includes(id)}
      onClick={(event) => {
        shift.current = event.shiftKey;
      }}
      onChange={() => {
        toggle(id, shift.current);
      }}
    />
  );
}

/** Shows once a row is selected: the count, the caller's actions, and a clear button. */
export function SelectionBar({
  noun = "row",
  inline = false,
  children,
  className,
}: {
  /** Singular; an "s" is added for more than one. */
  noun?: string;
  /** In the row of the "Select all" box, at its end, in place of a row of its own. */
  inline?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { selected, setSelected } = useTableSelection();
  const count = selected.length;
  return (
    <>
      <span role="status" className="sr-only">
        {count ? `${String(count)} selected` : ""}
      </span>
      {count ? (
        <div
          role="toolbar"
          aria-label="Actions for the selected rows"
          className={cn(
            "flex items-center gap-2 text-sm",
            inline
              ? "ml-auto whitespace-nowrap"
              : "flex-wrap border-b border-border-strong bg-primary/10 px-4 py-2",
            className,
          )}
        >
          <span className={cn("font-medium", inline ? "mr-1" : "mr-auto")}>
            {count}{" "}
            <span className={cn(inline && "max-sm:hidden")}>
              {count === 1 ? noun : `${noun}s`}{" "}
            </span>
            selected
          </span>
          {children}
          <IconButton
            size="icon-sm"
            label="Clear selection"
            onClick={() => {
              setSelected([]);
            }}
          >
            <Eraser aria-hidden="true" />
          </IconButton>
        </div>
      ) : null}
    </>
  );
}
