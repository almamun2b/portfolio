"use client";

import { cn } from "cn";
import { Check } from "lucide-react";
import { useId, type ReactNode } from "react";

export interface VisualOption {
  value: string;
  label: string;
  preview: ReactNode;
}

/**
 * A choice made by looking (icons, layouts, colours), on real radio buttons.
 * Each picture keeps its name under it, so it never relies on sight alone.
 */
export function VisualGrid({
  label,
  options,
  value,
  onValueChange,
  onPicked,
  name,
  columns = 3,
  compact = false,
  className,
}: {
  label: string;
  options: VisualOption[];
  value: string;
  onValueChange: (value: string) => void;
  /** Runs after a press, not after arrow keys (closes a popover). */
  onPicked?: () => void;
  name?: string;
  columns?: 2 | 3 | 4 | 6;
  /** Small tiles for a menu; the columns stay the same on phones. */
  compact?: boolean;
  className?: string;
}) {
  const fallback = useId();
  return (
    <fieldset
      className={cn(
        "relative grid",
        compact ? "gap-1.5" : "gap-2",
        {
          2: "grid-cols-2",
          3: "grid-cols-3",
          4: compact ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4",
          6: "grid-cols-3 sm:grid-cols-6",
        }[columns],
        className,
      )}
    >
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          title={compact ? option.label : undefined}
          className={cn(
            "relative flex min-w-0 cursor-pointer flex-col items-center border border-border-strong bg-card text-center transition-colors hover:border-primary/70 has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
            compact
              ? "gap-0.5 rounded-xl px-1 py-1.5 text-xs"
              : "gap-1.5 rounded-2xl p-2.5 text-xs",
          )}
        >
          <input
            type="radio"
            name={name ?? fallback}
            value={option.value}
            checked={option.value === value}
            onChange={() => {
              onValueChange(option.value);
            }}
            onClick={(event) => {
              // Arrow keys also raise a click, but without a pointer.
              if (event.detail > 0) onPicked?.();
            }}
            className="peer absolute size-px opacity-0"
          />
          <span
            aria-hidden="true"
            className={cn(
              "flex items-center justify-center [&_svg]:size-5",
              compact ? "h-7" : "h-10",
            )}
          >
            {option.preview}
          </span>
          <span
            className={cn(
              "w-full",
              // Small tiles wrap a long name instead of cutting it off.
              compact ? "line-clamp-2 leading-tight text-balance" : "truncate",
            )}
          >
            {option.label}
          </span>
          <Check
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 hidden size-3.5 text-primary-strong peer-checked:block"
          />
        </label>
      ))}
    </fieldset>
  );
}
