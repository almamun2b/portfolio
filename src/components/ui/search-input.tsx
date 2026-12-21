"use client";

import { Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Spinner } from "./spinner";
import { useUrlState } from "./use-url-state";

/**
 * Search box bound to ?searchTerm=. Without JS it is a GET form (press Enter); with JS
 * it also updates the URL as you type, after a short pause.
 */
export function SearchInput({
  action,
  defaultValue,
  placeholder = "Search",
  label,
  preserve = {},
}: {
  /** Page path the GET form submits to. */
  action: string;
  defaultValue: string;
  placeholder?: string;
  label: string;
  /** Other active params, kept by the no-JS form. */
  preserve?: Record<string, string | undefined>;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const { update, pending } = useUrlState();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  // Follow the URL when it changes elsewhere (back button, "Clear filters").
  const [syncedWith, setSyncedWith] = useState(defaultValue);
  if (syncedWith !== defaultValue) {
    setSyncedWith(defaultValue);
    setValue(defaultValue);
  }

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  function onChange(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (next.trim() !== defaultValue)
        update({ searchTerm: next.trim() || undefined });
    }, 350);
  }

  function onClear() {
    clearTimeout(timer.current);
    setValue("");
    inputRef.current?.focus();
    if (defaultValue !== "") update({ searchTerm: undefined });
  }

  return (
    <form
      role="search"
      action={action}
      method="get"
      className="relative w-full sm:max-w-sm"
      data-pending={pending ? "true" : undefined}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={inputRef}
        id={id}
        name="searchTerm"
        type="search"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        placeholder={placeholder}
        autoComplete="off"
        className="h-11 w-full rounded-2xl border border-input bg-card pr-16 pl-11 text-[0.92rem] text-foreground backdrop-blur-md transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/80 hover:border-primary/70 focus-visible:border-primary focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_22%,transparent)] focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
      />
      {Object.entries(preserve).map(([key, val]) =>
        val ? <input key={key} type="hidden" name={key} value={val} /> : null,
      )}
      <div className="absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-1.5">
        {pending ? (
          <span role="status" className="inline-flex items-center">
            <Spinner className="text-primary-strong" />
            <span className="sr-only">Searching</span>
          </span>
        ) : null}
        {value ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        ) : null}
      </div>
    </form>
  );
}
