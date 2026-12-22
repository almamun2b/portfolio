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
  className?: string;
}) {
  const fallback = useId();
  return (
    <fieldset
      className={cn(
        "relative grid gap-2",
        {
          2: "grid-cols-2",
          3: "grid-cols-3",
          4: "grid-cols-2 sm:grid-cols-4",
          6: "grid-cols-3 sm:grid-cols-6",
        }[columns],
        className,
      )}
    >
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-border-strong bg-card p-2.5 text-center text-xs transition-colors hover:border-primary/70 has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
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
            className="flex h-10 items-center justify-center [&_svg]:size-5"
          >
            {option.preview}
          </span>
          <span className="w-full truncate">{option.label}</span>
          <Check
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 hidden size-3.5 text-primary-strong peer-checked:block"
          />
        </label>
      ))}
    </fieldset>
  );
}
