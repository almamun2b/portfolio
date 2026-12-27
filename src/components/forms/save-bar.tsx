"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { useFormState } from "./form-state";

/** More names than this would fill a phone's screen. */
const SHOWN = 3;

/** The fields that keep the form from being saved, each a way to get there. */
function StillToFix() {
  const { problems, goTo } = useFormState();
  if (problems.length === 0) return null;
  const more = problems.length - SHOWN;
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
      To save, fix:
      {problems.slice(0, SHOWN).map(({ name, label }) => (
        <button
          key={name}
          type="button"
          onClick={() => {
            goTo(name);
          }}
          className="min-h-6 rounded-sm font-medium text-primary-strong underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {label}
        </button>
      ))}
      {more > 0 ? <span>and {more} more</span> : null}
    </p>
  );
}

/**
 * The foot of a long form: whether anything is unsaved, what still keeps it from
 * being saved, and the save button. It stays at the bottom of the window, so
 * saving never needs a scroll.
 */
export function SaveBar({ children }: { children: ReactNode }) {
  const { unsaved, pending, problems } = useFormState();
  return (
    <div
      data-save-bar={problems.length > 0 ? "to-fix" : ""}
      className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 rounded-3xl border border-border-strong bg-popover px-3 py-2 shadow-card sm:gap-3 sm:px-5 sm:py-3"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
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
        <StillToFix />
      </div>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
