"use client";

import { cn } from "cn";
import { Check, Minus } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type { Option } from "./use-selection";

/** The value of the "Select all" row; never submitted. */
export const ALL = "__all__";

export const optionId = (listId: string, index: number) =>
  `${listId}-option-${String(index)}`;

/**
 * The option list of SelectMenu and Combobox. Focus stays on the trigger, so
 * rows are plain elements and the highlighted one is passed as `active`.
 */
export function Listbox({
  id,
  label,
  rows,
  values,
  active,
  multiple,
  allState,
  empty = "No options",
  onActive,
  onPick,
}: {
  id: string;
  label: string;
  rows: Option[];
  values: string[];
  active: number;
  multiple: boolean;
  /** State of the "Select all" row. */
  allState?: "none" | "some" | "all";
  empty?: ReactNode;
  onActive: (index: number) => void;
  onPick: (row: Option) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  // Consecutive rows of one group share a labelled block.
  const blocks: { group: string | undefined; from: number; rows: Option[] }[] =
    [];
  rows.forEach((row, index) => {
    const last = blocks.at(-1);
    if (last && last.group === row.group && last.rows[0]?.value !== ALL)
      last.rows.push(row);
    else blocks.push({ group: row.group, from: index, rows: [row] });
  });

  const renderRow = (row: Option, index: number) => {
    const all = row.value === ALL;
    const selected = all ? allState === "all" : values.includes(row.value);
    const some = all && allState === "some";
    return (
      <div
        key={row.value}
        id={optionId(id, index)}
        role="option"
        aria-selected={selected}
        aria-disabled={row.disabled}
        data-active={index === active}
        onPointerMove={() => {
          if (index !== active && !row.disabled) onActive(index);
        }}
        onClick={() => {
          if (!row.disabled) onPick(row);
        }}
        className={cn(
          "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-sm transition-colors",
          "aria-disabled:cursor-not-allowed aria-disabled:opacity-45 data-[active=true]:bg-muted",
          !multiple && selected && "font-medium text-primary-strong",
        )}
      >
        {multiple ? (
          <span
            aria-hidden="true"
            className={cn(
              "grid size-4 shrink-0 place-items-center rounded-[0.35em] border border-input",
              (selected || some) &&
                "border-transparent bg-gradient-button text-primary-foreground",
            )}
          >
            {some ? (
              <Minus className="size-3" strokeWidth={3.5} />
            ) : selected ? (
              <Check className="size-3" strokeWidth={3.5} />
            ) : null}
          </span>
        ) : null}
        {row.icon ? (
          <span
            aria-hidden="true"
            className="shrink-0 text-muted-foreground [&_svg]:size-4"
          >
            {row.icon}
          </span>
        ) : null}
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className="truncate"
            style={row.font ? { fontFamily: row.font } : undefined}
          >
            {row.label}
          </span>
          {row.description ? (
            <span className="truncate text-xs font-normal text-muted-foreground">
              {row.description}
            </span>
          ) : null}
        </span>
        {!multiple && selected ? (
          <Check aria-hidden="true" className="size-4 shrink-0" />
        ) : null}
      </div>
    );
  };

  return (
    <div
      ref={listRef}
      id={id}
      role="listbox"
      aria-label={label}
      aria-multiselectable={multiple || undefined}
      // Keep focus on the trigger while choosing with the mouse.
      onPointerDown={(event) => {
        event.preventDefault();
      }}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      className="max-h-72 overflow-y-auto overscroll-contain p-1.5"
    >
      {rows.length === 0 ? (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      ) : null}
      {blocks.map((block) =>
        block.group ? (
          <div
            key={`${block.group}-${String(block.from)}`}
            role="group"
            aria-label={block.group}
          >
            <p
              aria-hidden="true"
              className="px-2.5 pt-2.5 pb-1 text-xs font-semibold text-muted-foreground"
            >
              {block.group}
            </p>
            {block.rows.map((row, i) => renderRow(row, block.from + i))}
          </div>
        ) : (
          block.rows.map((row, i) => renderRow(row, block.from + i))
        ),
      )}
    </div>
  );
}

export const allStateOf = (options: Option[], values: string[]) => {
  const enabled = options.filter((option) => !option.disabled);
  const chosen = enabled.filter((option) => values.includes(option.value));
  return chosen.length === 0
    ? "none"
    : chosen.length === enabled.length
      ? "all"
      : "some";
};
