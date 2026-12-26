import { cn } from "cn";
import type { ReactNode } from "react";
import type { SearchParamsInput } from "@/lib/url-state";
import { withParams } from "@/lib/url-state";
import {
  SortHeader,
  Table,
  TableScroll,
  TBody,
  TD,
  TH,
  THead,
  TRow,
} from "./table";
import {
  CARD_ACTIONS,
  CARD_FIELD,
  CARD_HEAD,
  CARD_LEAD,
  CARD_ROW,
  CARD_TITLE,
  CARDS,
  SORT_CHIP,
} from "./table-cards";
import { ReorderRows, TableReorder, type ReorderAction } from "./table-reorder";
import { SelectAllRows, SelectRow } from "./table-selection";

export interface Column<Row> {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** Query value for ?sort=; omit for columns that can't sort. */
  sortKey?: string;
  align?: "left" | "right";
  /** Visually hidden header (row actions). */
  srOnlyHeader?: boolean;
}

/** Lets the rows be dragged into another order, which is saved on drop. */
export interface RowReorder<Row> {
  action: ReorderAction;
  /** Names each row's handle. */
  getLabel: (row: Row) => string;
  /** When set, the order can't be changed now, and this explains why. */
  off?: string | undefined;
}

/**
 * Server-rendered table: sorting is links, so state lives in the URL and the
 * view is shareable. Pair with <Pagination> and a toolbar. `caption` names the
 * table for screen readers. Below `lg` the same table is laid out as cards
 * (table-cards.ts), so every column can be read without scrolling sideways:
 * the first column is the card's title, the others are fields with their name.
 */
export function DataTable<Row>({
  caption,
  columns,
  rows,
  getRowId,
  pathname,
  searchParams,
  sortBy,
  sortOrder,
  getRowLabel,
  reorder,
  className,
}: {
  caption: string;
  columns: Column<Row>[];
  rows: Row[];
  getRowId: (row: Row) => string;
  pathname: string;
  searchParams: SearchParamsInput;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  /** Adds a checkbox column; names each row's checkbox. Needs <TableSelection> around the table. */
  getRowLabel?: (row: Row) => string;
  /** Adds a drag handle at the start of each row. Not together with `getRowLabel`. */
  reorder?: RowReorder<Row>;
  className?: string;
}) {
  const cells = (row: Row) =>
    columns.map((column, index) => {
      const field = index > 0 && !column.srOnlyHeader;
      return (
        <TD
          key={column.id}
          className={cn(
            "lg:max-xl:px-3",
            column.align === "right" && "text-right",
            index === 0
              ? CARD_TITLE
              : column.srOnlyHeader
                ? CARD_ACTIONS
                : CARD_FIELD,
          )}
        >
          {field ? (
            // The column header already names the cell for screen readers.
            <span
              aria-hidden="true"
              className="text-xs text-muted-foreground lg:hidden"
            >
              {column.header}
            </span>
          ) : null}
          {field ? (
            <div className="min-w-0 lg:contents">{column.cell(row)}</div>
          ) : (
            column.cell(row)
          )}
        </TD>
      );
    });
  const sortable = columns.some((column) => column.sortKey);
  const table = (
    <TableScroll className={cn("max-lg:overflow-visible", className)}>
      <Table className="max-lg:block">
        <caption className="sr-only">{caption}</caption>
        <THead
          className={cn(
            "max-lg:static max-lg:block max-lg:rounded-t-[inherit]",
            !sortable && !getRowLabel && "max-lg:sr-only",
          )}
        >
          <tr
            role="row"
            className={cn(
              CARD_HEAD,
              sortable && "max-lg:before:content-['Sort_by']",
            )}
          >
            {getRowLabel ? (
              <TH className="w-12 pr-0 max-lg:order-first max-lg:h-auto max-lg:w-full max-lg:px-0 max-lg:py-1.5">
                <SelectAllRows>
                  <span className="lg:sr-only">
                    Select all
                    <span className="sr-only"> rows on this page</span>
                  </span>
                </SelectAllRows>
              </TH>
            ) : null}
            {reorder ? (
              <TH className="w-12 pr-0 max-lg:sr-only">
                <span className="sr-only">Reorder</span>
              </TH>
            ) : null}
            {columns.map((column) => {
              if (column.sortKey) {
                const active = sortBy === column.sortKey;
                const nextOrder =
                  active && sortOrder === "asc" ? "desc" : "asc";
                return (
                  <SortHeader
                    key={column.id}
                    label={column.header}
                    active={active}
                    dir={sortOrder ?? "asc"}
                    href={withParams(pathname, searchParams, {
                      sortBy: column.sortKey,
                      sortOrder: nextOrder,
                    })}
                    className={cn(
                      "lg:max-xl:px-3",
                      column.align === "right" && "text-right",
                      SORT_CHIP,
                    )}
                  />
                );
              }
              return (
                <TH
                  key={column.id}
                  className={cn(
                    "lg:max-xl:px-3",
                    column.align === "right" && "text-right",
                    "max-lg:sr-only",
                  )}
                >
                  {column.srOnlyHeader ? (
                    <span className="sr-only">{column.header}</span>
                  ) : (
                    column.header
                  )}
                </TH>
              );
            })}
          </tr>
        </THead>
        {reorder ? (
          <ReorderRows />
        ) : (
          <TBody className={cn(CARDS, "sm:max-lg:grid-cols-2")}>
            {rows.map((row) => (
              <TRow
                key={getRowId(row)}
                className={cn(
                  CARD_ROW,
                  "sm:max-lg:odd:border-r",
                  getRowLabel &&
                    "has-[[data-select-row]:checked]:bg-primary/10",
                )}
              >
                {getRowLabel ? (
                  <TD className={cn("w-12 pr-0", CARD_LEAD)}>
                    <SelectRow id={getRowId(row)} label={getRowLabel(row)} />
                  </TD>
                ) : null}
                {cells(row)}
              </TRow>
            ))}
          </TBody>
        )}
      </Table>
    </TableScroll>
  );
  if (!reorder) return table;
  return (
    <TableReorder
      action={reorder.action}
      off={reorder.off}
      rows={rows.map((row) => ({
        id: getRowId(row),
        label: reorder.getLabel(row),
        cells: cells(row),
      }))}
    >
      {table}
    </TableReorder>
  );
}

/** Same footprint as DataTable while data loads, so nothing jumps. */
export function TableSkeleton({
  rows = 6,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col divide-y divide-border">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-4 px-4 py-4">
          {Array.from({ length: columns }, (_, c) => (
            <div
              key={c}
              className={cn(
                "h-4 flex-1 rounded-full bg-linear-to-r/srgb from-muted via-border-strong to-muted bg-size-[200%_100%] motion-safe:animate-shimmer",
                c === 0 && "max-w-56 flex-[2]",
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
