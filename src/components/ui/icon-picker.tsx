"use client";

import { cn } from "cn";
import { ChevronDown, Search, Shapes } from "lucide-react";
import { useEffect, useState } from "react";
import {
  iconLabel,
  loadIconLibrary,
  searchIcons,
  type LibraryIcon,
} from "@/lib/icons/library";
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
import { Spinner } from "./spinner";
import { VisualGrid } from "./visual-grid";

const STEP = 60;

/** The icon library once it has arrived; "failed" when it could not. */
function useIconLibrary(needed: boolean) {
  const [icons, setIcons] = useState<LibraryIcon[] | "failed" | null>(null);
  useEffect(() => {
    if (!needed) return;
    let current = true;
    loadIconLibrary().then(
      (loaded) => {
        if (current) setIcons(loaded);
      },
      () => {
        if (current) setIcons("failed");
      },
    );
    return () => {
      current = false;
    };
  }, [needed]);
  return icons;
}

function Results({
  label,
  icons,
  value,
  onPick,
}: {
  label: string;
  icons: LibraryIcon[];
  value: string;
  onPick: (name: string, close: boolean) => void;
}) {
  const [shown, setShown] = useState(STEP);
  return (
    <div
      className="-mx-2.5 max-h-64 overflow-y-auto px-2.5 py-0.5"
      onScroll={(event) => {
        const { scrollTop, clientHeight, scrollHeight } = event.currentTarget;
        if (scrollHeight - scrollTop - clientHeight < 200)
          setShown((count) => Math.min(count + STEP, icons.length));
      }}
    >
      <VisualGrid
        label={label}
        compact
        columns={3}
        options={icons.slice(0, shown).map(({ name, label: text, Icon }) => ({
          value: name,
          label: text,
          preview: <Icon />,
        }))}
        value={value}
        onValueChange={(name) => {
          onPick(name, false);
        }}
        onPicked={() => {
          onPick("", true);
        }}
      />
    </div>
  );
}

function Panel({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
}) {
  const { open, setOpen } = usePopoverContext();
  const library = useIconLibrary(open);
  const [query, setQuery] = useState("");
  const ready = Array.isArray(library);
  const found = ready ? searchIcons(library, query) : [];
  return (
    <div className="flex flex-col gap-2">
      <InputGroup
        size="sm"
        type="search"
        aria-label="Search icons"
        placeholder="Search icons"
        before={<Search aria-hidden="true" />}
        data-autofocus=""
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          // Not the form's submit: take the best match.
          event.preventDefault();
          if (query && found[0]) {
            onValueChange(found[0].name);
            setOpen(false);
          }
        }}
      />
      {found.length ? (
        <Results
          // A new search starts at the top again.
          key={query}
          label={label}
          icons={found}
          value={value}
          onPick={(name, close) => {
            if (close) setOpen(false);
            else onValueChange(name);
          }}
        />
      ) : null}
      <p
        role="status"
        className={cn(
          "flex items-center justify-center gap-2 text-center text-xs text-muted-foreground",
          !found.length && "py-8",
        )}
      >
        {library === null ? (
          <>
            <Spinner /> Loading icons
          </>
        ) : library === "failed" ? (
          "The icons could not load. Close this and try again."
        ) : found.length ? (
          `${found.length.toLocaleString("en")} icons`
        ) : (
          "No icon matches"
        )}
      </p>
    </div>
  );
}

/**
 * Any icon of the Lucide library, found by name or meaning ("delete" finds the
 * bin). The value is the icon's Lucide name, e.g. "shopping-cart".
 */
export function IconPicker({
  label,
  value: controlled,
  defaultValue = "",
  onValueChange,
  placeholder = "Choose an icon",
  id,
  name,
  disabled,
  size = "md",
  className,
  ...aria
}: ControlProps & {
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
}) {
  const [value, setValue] = useControllableState({
    value: controlled,
    defaultValue,
    onChange: onValueChange,
  });
  const library = useIconLibrary(value !== "");
  const Chosen = Array.isArray(library)
    ? library.find((icon) => icon.name === value)?.Icon
    : undefined;
  const text = value ? iconLabel(value) : placeholder;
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
            {Chosen ? (
              <Chosen aria-hidden="true" className="size-4 shrink-0" />
            ) : (
              <Shapes
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            )}
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                !value && "text-muted-foreground",
              )}
            >
              {text}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          </button>
        </PopoverTrigger>
        <PopoverContent aria-label={label} className="w-72 p-2.5">
          <Panel label={label} value={value} onValueChange={setValue} />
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
