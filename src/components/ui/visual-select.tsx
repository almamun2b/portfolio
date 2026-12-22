"use client";

import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { FormValue } from "./_internal/form-value";
import { controlVariants, type ControlProps } from "./_internal/sizes";
import { useControllableState } from "./_internal/use-controllable-state";
import { InputGroup } from "./input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  usePopoverContext,
} from "./popover";
import { VisualGrid, type VisualOption } from "./visual-grid";

export type { VisualOption };

const SEARCH_FROM = 12;

function Panel({
  label,
  options,
  value,
  onValueChange,
}: {
  label: string;
  options: VisualOption[];
  value: string;
  onValueChange: (value: string) => void;
}) {
  const { setOpen } = usePopoverContext();
  const [query, setQuery] = useState("");
  const wanted = query.trim().toLowerCase();
  const shown = options.filter((o) => o.label.toLowerCase().includes(wanted));
  return (
    <div className="flex flex-col gap-2.5">
      {options.length > SEARCH_FROM ? (
        <InputGroup
          size="sm"
          aria-label={`Search ${label}`}
          placeholder="Search"
          data-autofocus=""
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      ) : null}
      {shown.length ? (
        <VisualGrid
          label={label}
          options={shown}
          value={value}
          onValueChange={onValueChange}
          onPicked={() => {
            setOpen(false);
          }}
          compact
          columns={3}
          className="-mx-2.5 max-h-64 overflow-y-auto px-2.5 py-0.5"
        />
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Nothing matches
        </p>
      )}
    </div>
  );
}

/** A picture grid behind a button: icons, layouts, colours. */
export function VisualSelect({
  label,
  options,
  value: controlled,
  defaultValue = "",
  onValueChange,
  emptyLabel,
  id,
  name,
  disabled,
  size = "md",
  className,
  ...aria
}: ControlProps & {
  label: string;
  options: VisualOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Offers "nothing chosen" under this name. */
  emptyLabel?: string;
}) {
  const [value, setValue] = useControllableState({
    value: controlled,
    defaultValue,
    onChange: onValueChange,
  });
  const all = emptyLabel
    ? [{ value: "", label: emptyLabel, preview: "–" }, ...options]
    : options;
  const selected = all.find((option) => option.value === value);
  const text = selected?.label ?? "Choose…";
  return (
    <div className={cn("w-full", className)}>
      <Popover align="start">
        <PopoverTrigger className="w-full">
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-label={`${label}: ${text}`}
            {...aria}
            className={cn(
              controlVariants({ size }),
              "flex cursor-pointer items-center gap-2.5 text-left",
            )}
          >
            {selected ? (
              <span
                aria-hidden="true"
                className="grid size-5 shrink-0 place-items-center overflow-hidden [&_svg]:size-4"
              >
                {selected.preview}
              </span>
            ) : null}
            <span className="min-w-0 flex-1 truncate">{text}</span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          </button>
        </PopoverTrigger>
        <PopoverContent aria-label={label} className="w-72 p-2.5">
          <Panel
            label={label}
            options={all}
            value={value}
            onValueChange={setValue}
          />
        </PopoverContent>
      </Popover>
      <FormValue
        name={name}
        values={[value]}
        disabled={disabled}
        onReset={() => {
          setValue(defaultValue);
        }}
      />
    </div>
  );
}
