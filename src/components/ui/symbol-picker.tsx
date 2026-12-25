"use client";

import { Omega, Search, Smile } from "lucide-react";
import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import { cn } from "cn";

import { IconButton } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import {
  codeOf,
  loadSymbols,
  searchSymbols,
  type SymbolGroup,
  type SymbolItem,
  type SymbolKind,
} from "@/lib/symbols/symbols";

// Emoji and special characters to choose from: `EmojiPicker` and
// `CharacterPicker` are a button with the list behind it, `SymbolPanel` is the
// list alone, for a window of your own. All they do is hand over the character
// that was chosen; `insertText()` puts one at the cursor of a text field.

const RECENT = "Recent";
const KEEP = 24;
const storeKey = (kind: SymbolKind) => `recent-${kind}`;

function recentChars(kind: SymbolKind): string[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(storeKey(kind)) ?? "[]",
    );
    return Array.isArray(stored)
      ? stored.filter((char) => typeof char === "string")
      : [];
  } catch {
    return [];
  }
}

function remember(kind: SymbolKind, char: string) {
  try {
    const next = [char, ...recentChars(kind).filter((c) => c !== char)];
    localStorage.setItem(storeKey(kind), JSON.stringify(next.slice(0, KEEP)));
  } catch {
    // Private windows may refuse to store it; the character is still chosen.
  }
}

/** The arrow keys walk over the squares, by row and by column. */
function walk(event: KeyboardEvent<HTMLDivElement>) {
  const all = [...event.currentTarget.querySelectorAll<HTMLElement>("button")];
  const index = all.indexOf(document.activeElement as HTMLElement);
  const top = all[0]?.offsetTop;
  const perRow = all.filter((item) => item.offsetTop === top).length;
  const next = {
    ArrowRight: index + 1,
    ArrowLeft: index - 1,
    ArrowDown: index + perRow,
    ArrowUp: index - perRow,
    Home: 0,
    End: all.length - 1,
  }[event.key];
  if (next === undefined || index < 0) return;
  event.preventDefault();
  all[next]?.focus();
}

function Squares({
  items,
  kind,
  label,
  onLook,
  onPick,
}: {
  items: SymbolItem[];
  kind: SymbolKind;
  label: string;
  onLook: (item: SymbolItem) => void;
  onPick: (item: SymbolItem) => void;
}) {
  const [at, setAt] = useState("");
  const current = items.some(({ char }) => char === at) ? at : items[0]?.char;
  return (
    <div
      role="group"
      aria-label={label}
      onKeyDown={walk}
      className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1"
    >
      {items.map((item) => (
        <button
          key={item.char}
          type="button"
          tabIndex={item.char === current ? 0 : -1}
          aria-label={item.label}
          title={item.label}
          onFocus={() => {
            setAt(item.char);
            onLook(item);
          }}
          onPointerEnter={() => {
            onLook(item);
          }}
          onClick={() => {
            onPick(item);
          }}
          className={cn(
            "grid h-10 cursor-pointer place-items-center rounded-lg border border-transparent hover:border-primary hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-ring",
            kind === "emoji"
              ? "text-2xl"
              : item.show === item.char
                ? "border-border text-xl"
                : "border-border font-mono text-[10px]",
          )}
        >
          {item.show}
        </button>
      ))}
    </div>
  );
}

/** The searchable list: kinds, the ones used lately, and what the one under the pointer is called. */
export function SymbolPanel({
  kind,
  onPick,
  className,
}: {
  kind: SymbolKind;
  onPick: (char: string) => void;
  className?: string;
}) {
  const [groups, setGroups] = useState<SymbolGroup[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [recent] = useState(() => recentChars(kind));
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");
  const [look, setLook] = useState<SymbolItem | null>(null);

  useEffect(() => {
    let gone = false;
    loadSymbols[kind]().then(
      (loaded) => {
        if (!gone) setGroups(loaded);
      },
      () => {
        if (!gone) setFailed(true);
      },
    );
    return () => {
      gone = true;
    };
  }, [kind]);

  if (failed)
    return (
      <p role="alert" className="py-10 text-center text-sm text-error">
        The list could not be loaded. Check your connection and open it again.
      </p>
    );
  if (!groups)
    return (
      <div className="grid h-80 place-items-center">
        <Spinner />
      </div>
    );

  const every = groups.flatMap(({ items }) => items);
  const used = recent.flatMap(
    (char) => every.find((item) => item.char === char) ?? [],
  );
  const all = used.length ? [{ name: RECENT, items: used }, ...groups] : groups;
  const open = all.find(({ name }) => name === group) ?? all[0];
  const searching = query.trim() !== "";
  const items = searching ? searchSymbols(groups, query) : (open?.items ?? []);
  const pick = (item: SymbolItem) => {
    remember(kind, item.char);
    onPick(item.char);
  };
  const noun = kind === "emoji" ? "emoji" : "characters";

  return (
    <div
      className={cn("flex flex-col gap-3", className)}
      onKeyDown={(event) => {
        // It can lie inside a form, which Enter would send.
        if (
          event.key !== "Enter" ||
          !(event.target instanceof HTMLInputElement)
        )
          return;
        event.preventDefault();
        if (items[0]) pick(items[0]);
      }}
    >
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 z-1 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          size="sm"
          type="text"
          autoComplete="off"
          autoFocus
          data-autofocus
          aria-label={`Search ${noun}`}
          placeholder={
            kind === "emoji" ? "heart, laugh, rocket…" : "euro, arrow, half…"
          }
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          className="pl-9"
        />
      </div>
      <div role="group" aria-label="Kinds" className="flex flex-wrap gap-1.5">
        {all.map(({ name }) => (
          <button
            key={name}
            type="button"
            aria-pressed={!searching && name === open?.name}
            onClick={() => {
              setQuery("");
              setGroup(name);
            }}
            className="cursor-pointer rounded-full border border-border-strong px-3 py-1 text-xs font-medium transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:text-primary-strong"
          >
            {name}
          </button>
        ))}
      </div>
      <div className="h-[min(18rem,40dvh)] overflow-y-auto p-0.5">
        {items.length ? (
          <Squares
            // From the top again for each list.
            key={searching ? "search" : open?.name}
            items={items}
            kind={kind}
            label={searching ? "Results" : (open?.name ?? "")}
            onLook={setLook}
            onPick={pick}
          />
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No match for “{query.trim()}”
          </p>
        )}
      </div>
      <p className="sr-only" role="status">
        {searching ? `${items.length} found` : ""}
      </p>
      <p
        aria-hidden="true"
        className="flex h-10 items-center gap-3 border-t border-border pt-3 text-sm"
      >
        {look ? (
          <>
            <span className="text-2xl">{look.show}</span>
            <span className="min-w-0 flex-1 truncate first-letter:uppercase">
              {look.label}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {codeOf(look.char)}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">Press one to choose it.</span>
        )}
      </p>
    </div>
  );
}

interface PickerProps {
  /** Gets the chosen character, after the list has closed. */
  onPick: (char: string) => void;
  /** The name of the button and of the list. */
  label?: string;
  disabled?: boolean;
  /** A button of your own in place of the small icon. */
  children?: ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>;
}

function SymbolPicker({
  kind,
  label,
  icon: Icon,
  onPick,
  disabled = false,
  children,
}: PickerProps & {
  kind: SymbolKind;
  label: string;
  icon: typeof Smile;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger>
        {children ?? (
          <IconButton label={label} title={label} disabled={disabled}>
            <Icon aria-hidden="true" />
          </IconButton>
        )}
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        className="w-[min(23rem,calc(100vw-1rem))] p-3"
      >
        <SymbolPanel
          kind={kind}
          onPick={(char) => {
            setOpen(false);
            // Once the focus is back, so the caller can move it on.
            requestAnimationFrame(() => {
              onPick(char);
            });
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/** A button that opens every emoji. */
export const EmojiPicker = ({ label = "Emoji", ...props }: PickerProps) => (
  <SymbolPicker kind="emoji" icon={Smile} label={label} {...props} />
);

/** A button that opens the characters a keyboard doesn't have: €, ½, →, π. */
export const CharacterPicker = ({
  label = "Special character",
  ...props
}: PickerProps) => (
  <SymbolPicker kind="characters" icon={Omega} label={label} {...props} />
);
