"use client";

import { cn } from "cn";
import { ChevronDown, Search } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Chip } from "./_internal/chip";
import { FormValue } from "./_internal/form-value";
import { ALL, allStateOf, Listbox, optionId } from "./_internal/listbox";
import { isLetter } from "./_internal/move-focus";
import {
  controlVariants,
  GROUP_SIZE,
  type ControlProps,
} from "./_internal/sizes";
import { floatingClass, useNativePopover } from "./_internal/use-floating";
import { useListbox } from "./_internal/use-listbox";
import {
  filterOptions,
  toggleAll,
  useSelection,
  type Option,
  type SelectionProps,
} from "./_internal/use-selection";

export type { Option };

const SHOWN_CHIPS = 3;

/**
 * Custom select (WAI-ARIA select-only combobox) with icons, descriptions and
 * groups, for one value or, with `multiple`, several shown as chips. Focus
 * stays on the button; arrows, Home/End and typing move the highlight. With
 * `searchable` the panel starts with a search field that takes the focus. Use
 * the native <Select> when plain text options are enough.
 */
export function SelectMenu(
  props: SelectionProps &
    ControlProps & {
      options: Option[];
      /** Accessible name, unless a <label htmlFor> names the control. */
      label: string;
      placeholder?: string;
      /** A search field inside the panel, for long lists. */
      searchable?: boolean;
      searchPlaceholder?: string;
      emptyText?: string;
    },
) {
  const {
    options,
    label,
    placeholder = "Select…",
    searchable = false,
    searchPlaceholder = "Search…",
    emptyText = "Nothing matches",
    id,
    name,
    disabled,
    size = "md",
    className,
  } = props;
  const multiple = props.multiple === true;
  const listId = useId();
  const panelId = useId();
  const valueId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const { values, setValues, initial, toggle, full } = useSelection(props);
  const {
    open,
    anchorRef,
    panelRef,
    show,
    hide,
    onBeforeToggle,
    onToggle: track,
  } = useNativePopover({ matchWidth: true });

  const matches = filterOptions(options, query);
  const rows: Option[] = [
    ...(multiple && props.selectAll && matches.length > 0
      ? [{ value: ALL, label: query ? "Select all matches" : "Select all" }]
      : []),
    ...matches.map((option) =>
      full && !values.includes(option.value)
        ? { ...option, disabled: true }
        : option,
    ),
  ];
  const pick = (row: Option) => {
    if (row.value === ALL) setValues(toggleAll(values, matches, props.max));
    else if (!multiple && props.clearable && values.includes(row.value))
      setValues([]);
    else toggle(row.value);
    if (!multiple) hide();
  };
  const { active, setActive, onKeyDown } = useListbox({
    rows,
    open,
    typeahead: !searchable,
    onOpen: show,
    onPick: pick,
  });

  const chosen = values
    .map((value) => options.find((option) => option.value === value))
    .filter((option) => option !== undefined);
  const first = chosen[0];

  return (
    <div className={cn("relative w-full", className)}>
      <button
        type="button"
        id={id}
        ref={(node) => {
          anchorRef.current = node;
        }}
        role="combobox"
        popoverTarget={panelId}
        aria-haspopup={searchable ? "dialog" : "listbox"}
        aria-expanded={open}
        aria-controls={searchable ? panelId : listId}
        aria-activedescendant={
          open && !searchable && active >= 0
            ? optionId(listId, active)
            : undefined
        }
        aria-label={id ? undefined : label}
        aria-describedby={cn(props["aria-describedby"], valueId)}
        aria-invalid={props["aria-invalid"]}
        disabled={disabled}
        onKeyDown={(event) => {
          // Typing on the closed button starts the search with that letter.
          if (searchable && !open && isLetter(event)) {
            event.preventDefault();
            setQuery(event.key);
            show();
          } else onKeyDown(event);
        }}
        className={cn(
          controlVariants({ size }),
          "flex cursor-pointer items-center gap-2 text-left",
          multiple && [GROUP_SIZE[size], "h-auto py-1"],
        )}
      >
        <span
          id={valueId}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5"
        >
          {!first ? (
            <span className="truncate text-muted-foreground">
              {placeholder}
            </span>
          ) : multiple ? (
            <>
              {chosen.slice(0, SHOWN_CHIPS).map((option) => (
                <Chip key={option.value} label={option.label}>
                  {option.label}
                </Chip>
              ))}
              {chosen.length > SHOWN_CHIPS ? (
                <span className="text-xs text-muted-foreground">
                  +{chosen.length - SHOWN_CHIPS} more
                </span>
              ) : null}
            </>
          ) : (
            <>
              {first.icon ? (
                <span
                  aria-hidden="true"
                  className="text-muted-foreground [&_svg]:size-4"
                >
                  {first.icon}
                </span>
              ) : null}
              <span className="truncate">{first.label}</span>
            </>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>
      <div
        id={panelId}
        ref={panelRef}
        popover="auto"
        role={searchable ? "dialog" : undefined}
        aria-label={searchable ? label : undefined}
        onToggle={(event) => {
          track(event);
          if (event.newState === "open")
            searchRef.current?.focus({ preventScroll: true });
          else setQuery("");
        }}
        // Tabbing out of the search closes the panel, as it does for a select.
        onBlur={(event) => {
          const to = event.relatedTarget;
          if (
            to &&
            !event.currentTarget.contains(to) &&
            !anchorRef.current?.contains(to)
          )
            hide();
        }}
        // Before, not after, so a key pressed right away already moves from here.
        onBeforeToggle={(event) => {
          onBeforeToggle(event);
          if (event.newState === "open")
            setActive(
              Math.max(
                0,
                rows.findIndex((row) => values.includes(row.value)),
              ),
            );
        }}
        className={cn(floatingClass)}
      >
        {open && searchable ? (
          <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
            <Search
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              autoComplete="off"
              spellCheck={false}
              aria-label={`Search ${label}`}
              aria-autocomplete="list"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={
                active >= 0 ? optionId(listId, active) : undefined
              }
              placeholder={searchPlaceholder}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              className="h-6 w-full min-w-40 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <span role="status" className="sr-only">
              {`${String(matches.length)} ${matches.length === 1 ? "option" : "options"}`}
            </span>
          </div>
        ) : null}
        {open ? (
          <Listbox
            id={listId}
            label={label}
            rows={rows}
            values={values}
            active={active}
            multiple={multiple}
            allState={allStateOf(matches, values)}
            empty={emptyText}
            onActive={setActive}
            onPick={pick}
          />
        ) : null}
        {open && multiple ? (
          <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2 text-xs text-muted-foreground">
            <span role="status">
              {values.length}
              {props.max === undefined ? "" : ` of ${String(props.max)}`}{" "}
              selected
            </span>
            <button
              type="button"
              disabled={values.length === 0}
              onClick={() => {
                setValues([]);
              }}
              className="cursor-pointer rounded font-medium text-primary-strong hover:underline disabled:pointer-events-none disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        ) : null}
      </div>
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
