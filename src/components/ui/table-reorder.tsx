"use client";

import { cn } from "cn";
import { ArrowDown, ArrowUp } from "lucide-react";
import {
  createContext,
  startTransition,
  use,
  useOptimistic,
  useState,
  type ReactNode,
} from "react";
import type { ActionResult } from "@/lib/action-result";
import { inOrder } from "@/lib/reorder";
import { SortHandle } from "./_internal/sort-handle";
import { useSortable } from "./_internal/use-sortable";
import { DropdownItem } from "./dropdown";
import { TBody, TD, TRow } from "./table";
import { CARD_LEAD, CARD_ROW, CARDS } from "./table-cards";
import { toast } from "./toast";

// Row order for the server-rendered <DataTable>: the server passes finished
// cells, and this part only puts the rows in order. A drop saves at once; the
// new order shows until the server's own arrives, and goes back if it fails.

export interface ReorderRow {
  id: string;
  /** Names the row's handle. */
  label: string;
  /** The row's <td> elements. */
  cells: ReactNode;
}

export type ReorderAction = (
  prev: null,
  input: { ids: string[] },
) => Promise<ActionResult<unknown>>;

type Sortable = ReturnType<
  typeof useSortable<ReorderRow, HTMLTableSectionElement>
>;
interface Reorder extends Omit<Sortable, "message"> {
  rows: ReorderRow[];
  off: string | undefined;
}

const ReorderContext = createContext<Reorder | null>(null);

function useTableReorder() {
  const context = use(ReorderContext);
  if (!context)
    throw new Error("Table reorder must be used inside <TableReorder>");
  return context;
}

/** Goes around the table; <ReorderRows> and <ReorderItems> are used inside. */
export function TableReorder({
  rows: saved,
  action,
  off,
  children,
}: {
  rows: ReorderRow[];
  /** Saves the ids of this page in their new order. */
  action: ReorderAction;
  /** When set, the order can't be changed now, and this explains why. */
  off?: string | undefined;
  children: ReactNode;
}) {
  const [saving, setSaving] = useOptimistic<string[] | null>(null);
  // The steps of a keyboard move, before it is dropped.
  const [preview, setPreview] = useState<string[] | null>(null);
  const order = preview ?? saving;
  const rows = order ? inOrder(saved, order) : saved;

  const save = (next: ReorderRow[]) => {
    setPreview(null);
    const ids = next.map((row) => row.id);
    const now = saving ? inOrder(saved, saving) : saved;
    if (now.every((row, index) => row.id === ids[index])) return;
    startTransition(async () => {
      setSaving(ids);
      try {
        const result = await action(null, { ids });
        if (!result.ok) toast.error(result.error);
      } catch {
        toast.error("The new order wasn't saved. Try again.");
      }
    });
  };

  const { message, ...sortable } = useSortable<
    ReorderRow,
    HTMLTableSectionElement
  >({
    items: rows,
    getLabel: (row) => row.label,
    disabled: Boolean(off),
    onReorder: (next) => {
      setPreview(next.map((row) => row.id));
    },
    onDrop: save,
    onCancel: () => {
      setPreview(null);
    },
    // <TableScroll>, which goes around every table.
    getScroller: (body) => body.closest("table")?.parentElement,
  });

  return (
    <ReorderContext value={{ ...sortable, rows, off }}>
      {children}
      <p role="status" className="sr-only">
        {message}
      </p>
    </ReorderContext>
  );
}

/** The table body, with a handle at the start of each row. */
export function ReorderRows() {
  const { rows, container, off, rowState, handleProps } = useTableReorder();
  return (
    <TBody ref={container} className={CARDS}>
      {rows.map((row, index) => {
        const { dragging, held, aside, style } = rowState(row, index);
        return (
          <TRow
            key={row.id}
            style={
              aside === null
                ? style
                : { transform: `translateY(${String(aside)}px)` }
            }
            className={cn(
              "relative",
              CARD_ROW,
              dragging &&
                "z-[5] bg-card-solid shadow-lift transition-none hover:bg-card-solid",
              held && "bg-primary/10 hover:bg-primary/10",
              // The gap they leave is where the row will land.
              aside !== null &&
                "motion-safe:transition-transform motion-safe:duration-200",
            )}
          >
            <TD className={cn("w-12 pr-0 pl-2", CARD_LEAD)}>
              <SortHandle
                {...handleProps(row, index)}
                {...(off && {
                  "aria-disabled": true,
                  "aria-pressed": undefined,
                  title: off,
                  className:
                    "cursor-not-allowed touch-auto opacity-45 active:cursor-not-allowed",
                  // A finger has no hover to show the title.
                  onClick: () => {
                    toast.info(off);
                  },
                })}
              />
            </TD>
            {row.cells}
          </TRow>
        );
      })}
    </TBody>
  );
}

/** "Move up" and "Move down" for the row's own menu. */
export function ReorderItems({ id }: { id: string }) {
  const { rows, off, move } = useTableReorder();
  const index = rows.findIndex((row) => row.id === id);
  const last = index === rows.length - 1;
  return (
    <>
      <DropdownItem
        icon={<ArrowUp aria-hidden="true" />}
        disabledReason={
          off ?? (index === 0 ? "It is the first on this page." : undefined)
        }
        onSelect={() => {
          move(index, index - 1);
        }}
      >
        Move up
      </DropdownItem>
      <DropdownItem
        icon={<ArrowDown aria-hidden="true" />}
        disabledReason={
          off ?? (last ? "It is the last on this page." : undefined)
        }
        onSelect={() => {
          move(index, index + 1);
        }}
      >
        Move down
      </DropdownItem>
    </>
  );
}
