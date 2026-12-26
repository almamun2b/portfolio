"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { useFormState } from "./form-state";

/**
 * The foot of a long form: whether anything is unsaved, and the save button. It
 * stays at the bottom of the window, so saving never needs a scroll.
 */
export function SaveBar({ children }: { children: ReactNode }) {
  const { unsaved, pending } = useFormState();
  return (
    <div
      data-save-bar=""
      className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 rounded-3xl border border-border-strong bg-popover px-3 py-2 shadow-card sm:gap-3 sm:px-5 sm:py-3"
    >
      <p role="status" className="flex items-center gap-2 text-sm">
        <span
          aria-hidden="true"
          className={cn(
            "size-2 rounded-full",
            unsaved ? "bg-warning" : "bg-success",
          )}
        />
        {pending
          ? "Saving"
          : unsaved
            ? "Unsaved changes"
            : "No unsaved changes"}
      </p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
