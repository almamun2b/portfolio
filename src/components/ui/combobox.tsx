"use client";

import { cn } from "cn";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Chip } from "./_internal/chip";
import { FormValue } from "./_internal/form-value";
import { ALL, allStateOf, Listbox, optionId } from "./_internal/listbox";
import { controlGroup, GROUP_SIZE, type ControlProps } from "./_internal/sizes";
import { floatingClass, useFloatingPosition } from "./_internal/use-floating";
import { useListbox } from "./_internal/use-listbox";
import {
  toggleAll,
  useSelection,
  type Option,
  type SelectionProps,
} from "./_internal/use-selection";
import { Spinner } from "./spinner";

export type { Option };

/** Options from a server while typing: debounced, and stale answers are dropped. */
function useAsyncOptions(
  load: ((query: string) => Promise<Option[]>) | undefined,
  query: string,
  open: boolean,
) {
  const [state, setState] = useState<{
    query: string;
    options: Option[];
    failed: boolean;
  } | null>(null);
  useEffect(() => {
    if (!load || !open) return;
    let live = true;
    const timer = setTimeout(() => {
      load(query).then(
        (options) => {
          if (live) setState({ query, options, failed: false });
        },
        () => {
          if (live) setState({ query, options: [], failed: true });
        },
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [load, query, open]);
  return {
    options: state?.options ?? [],
    failed: state?.failed ?? false,
    loading: load !== undefined && open && state?.query !== query,
  };
}

/**
 * Text field that filters a list (WAI-ARIA editable combobox): one value, or
 * several as chips with `multiple`. Pass `options`, or `loadOptions` to search
 * on a server.
 */
export function Combobox(
  props: SelectionProps &
    ControlProps & {
      options?: Option[];
      /** Keep this function stable (module scope or useCallback). */
      loadOptions?: (query: string) => Promise<Option[]>;
      label: string;
      placeholder?: string;
      emptyText?: string;
    },
) {
  const {
    options: fixed = [],
    loadOptions,
    label,
    placeholder = "Search…",
    emptyText = "Nothing matches",
    id,
    name,
    disabled,
    size = "md",
    className,
  } = props;
  const multiple = props.multiple === true;
  const listId = useId();
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  // null: nothing typed since the list opened, so every option shows.
  const [query, setQuery] = useState<string | null>(null);
  // Labels of chosen options, kept when a new search no longer lists them.
  const [known, setKnown] = useState<Option[]>([]);
  const { values, setValues, initial, toggle, full } = useSelection(props);
  const remote = useAsyncOptions(loadOptions, query?.trim() ?? "", open);
  const all = loadOptions ? remote.options : fixed;

  const wanted = query?.trim().toLowerCase() ?? "";
  const matches =
    loadOptions || !wanted
      ? all
      : all.filter((option) =>
          `${option.label} ${option.description ?? ""}`
            .toLowerCase()
            .includes(wanted),
        );
  const rows: Option[] = [
    ...(multiple && props.selectAll && matches.length > 1
      ? [{ value: ALL, label: wanted ? "Select all matches" : "Select all" }]
      : []),
    ...matches.map((option) =>
      full && !values.includes(option.value)
        ? { ...option, disabled: true }
        : option,
    ),
  ];
  const labelOf = (value: string) =>
    [...all, ...known].find((option) => option.value === value)?.label ?? value;

  useFloatingPosition({ anchorRef, panelRef, open, matchWidth: true });
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const shown = panel.matches(":popover-open");
    if (open && !shown) panel.showPopover();
    if (!open && shown) panel.hidePopover();
  }, [open]);

  const close = () => {
    setOpen(false);
    setQuery(null);
  };
  const pick = (row: Option) => {
    if (row.value === ALL) {
      setValues(toggleAll(values, matches, props.max));
      setKnown((current) => [...current, ...matches]);
      return;
    }
    toggle(row.value);
    setKnown((current) => [...current, row]);
    if (multiple) setQuery(null);
    else close();
  };
  const { active, setActive, onKeyDown } = useListbox({
    rows,
    open,
    typeahead: false,
    onOpen: () => {
      setOpen(true);
    },
    onPick: pick,
  });

  const only = multiple ? undefined : values[0];
  const text = query ?? (only === undefined ? "" : labelOf(only));
  return (
    <div
      className={cn("relative w-full", className)}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        // An emptied field means "no value" where that is allowed.
        if (query === "" && only !== undefined && props.clearable)
          setValues([]);
        close();
      }}
    >
      <div
        ref={anchorRef}
        data-invalid={props["aria-invalid"] ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        onClick={() => {
          if (disabled) return;
          inputRef.current?.focus();
          setOpen(true);
        }}
        className={cn(
          controlGroup,
          GROUP_SIZE[size],
          "cursor-text flex-wrap gap-1.5 py-1 pr-9",
        )}
      >
        {multiple
          ? values.map((value) => (
              <Chip
                key={value}
                label={labelOf(value)}
                disabled={disabled}
                onRemove={() => {
                  setValues(values.filter((v) => v !== value));
                }}
              >
                {labelOf(value)}
              </Chip>
            ))
          : null}
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && active >= 0 && active < rows.length
              ? optionId(listId, active)
              : undefined
          }
          aria-label={id ? undefined : label}
          aria-describedby={props["aria-describedby"]}
          aria-invalid={props["aria-invalid"]}
          disabled={disabled}
          placeholder={multiple && values.length ? undefined : placeholder}
          value={text}
          onFocus={(event) => {
            if (!multiple) event.currentTarget.select();
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && open) {
              // Only the list closes, not a dialog around it.
              event.preventDefault();
              event.stopPropagation();
              close();
              return;
            }
            if (event.key === "Backspace" && multiple && text === "") {
              setValues(values.slice(0, -1));
              return;
            }
            onKeyDown(event);
          }}
          className="h-6 min-w-20 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/80 disabled:cursor-not-allowed"
        />
        <span className="absolute right-3 flex items-center gap-1 text-muted-foreground">
          {remote.loading ? <Spinner /> : null}
          {props.clearable && values.length && !disabled ? (
            <button
              type="button"
              aria-label={`Clear ${label}`}
              onClick={(event) => {
                event.stopPropagation();
                setValues([]);
                setQuery(null);
                inputRef.current?.focus();
              }}
              className="grid size-6 cursor-pointer place-items-center rounded-full hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          ) : null}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-4 transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </span>
      </div>
      <div ref={panelRef} popover="manual" className={floatingClass}>
        {open ? (
          <Listbox
            id={listId}
            label={label}
            rows={rows}
            values={values}
            active={active}
            multiple={multiple}
            allState={allStateOf(matches, values)}
            empty={
              remote.loading
                ? "Searching…"
                : remote.failed
                  ? "The search failed. Type again to retry."
                  : emptyText
            }
            onActive={setActive}
            onPick={pick}
          />
        ) : null}
      </div>
      <span role="status" className="sr-only">
        {open && !remote.loading
          ? `${String(matches.length)} ${matches.length === 1 ? "option" : "options"}`
          : ""}
      </span>
      <FormValue
        name={name}
        values={values}
        disabled={disabled}
        onReset={() => {
          setValues(initial);
        }}
      />
    </div>
  );
}
