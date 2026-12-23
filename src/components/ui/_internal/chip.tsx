"use client";

import { cn } from "cn";
import { X } from "lucide-react";
import type { ReactNode } from "react";

/** A chosen value or tag, with an optional remove button. */
export function Chip({
  children,
  label,
  onRemove,
  disabled,
  className,
}: {
  children: ReactNode;
  /** Plain text of the chip, for the remove button's name. */
  label: string;
  onRemove?: () => void;
  disabled?: boolean | undefined;
  className?: string;
}) {
  return (
    <span
      aria-disabled={disabled}
      className={cn(
        "inline-flex h-6 max-w-full items-center gap-1 rounded-full border border-border-strong bg-muted pl-2.5 text-xs font-medium text-primary-strong",
        onRemove ? "pr-0.5" : "pr-2.5",
        className,
      )}
    >
      <span className="truncate">{children}</span>
      {onRemove ? (
        <button
          type="button"
          disabled={disabled}
          aria-label={`Remove ${label}`}
          // Keep focus in the field, and don't open a list behind the chip.
          onPointerDown={(event) => {
            event.preventDefault();
          }}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-primary/15 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none"
        >
          <X aria-hidden="true" className="size-3" />
        </button>
      ) : null}
    </span>
  );
}
