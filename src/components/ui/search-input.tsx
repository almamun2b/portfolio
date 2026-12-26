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

  // Searches asked for whose answer isn't here yet.
  const [sent, setSent] = useState<string[]>([]);

  // Follow the URL when it changes elsewhere (back button, "Clear filters"), but
  // not when it only caught up with this field: more may have been typed since.
  const [syncedWith, setSyncedWith] = useState(defaultValue);
  if (syncedWith !== defaultValue) {
    setSyncedWith(defaultValue);
    const own = sent.indexOf(defaultValue);
    setSent(sent.slice(own + 1));
    if (own === -1) {
      setSent([]);
      setValue(defaultValue);
    }
  }

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  function search(text: string) {
    clearTimeout(timer.current);
    const term = text.trim();
    if (term === (sent.at(-1) ?? defaultValue)) return;
    setSent([...sent, term]);
    update({ searchTerm: term || undefined });
  }

  // The timer has to see the searches that were sent while it waited.
  const searchLatest = useRef(search);
  useEffect(() => {
    searchLatest.current = search;
  });

  function onChange(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      searchLatest.current(next);
    }, 350);
  }

  function onClear() {
    setValue("");
    inputRef.current?.focus();
    search("");
  }

  return (
    <form
      role="search"
      action={action}
      method="get"
      onSubmit={(event) => {
        event.preventDefault();
        search(value);
      }}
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
        className="h-11 w-full rounded-2xl border border-input bg-card pr-16 pl-11 text-[0.95rem] text-foreground backdrop-blur-md transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/80 hover:border-primary/70 focus-visible:border-primary focus-visible:shadow-focus focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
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
