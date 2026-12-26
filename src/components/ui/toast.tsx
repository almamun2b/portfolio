"use client";

import { cn } from "cn";
import { CircleCheck, Info, TriangleAlert, CircleX, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Spinner } from "./spinner";
import {
  dismissToast,
  pauseToasts,
  resumeToasts,
  toastItems,
  subscribeToToasts,
  type ToastPosition,
  type ToastTone,
} from "./toast-store";

export { toast } from "./toast-store";
export type { ToastPosition } from "./toast-store";

const ICONS = {
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleX,
  info: Info,
} as const;

const TONES: Record<ToastTone, string> = {
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
  info: "text-secondary-strong",
  loading: "text-primary-strong",
};

const POSITIONS: Record<ToastPosition, string> = {
  "top-left": "top-0 sm:items-start",
  "top-center": "top-0",
  "top-right": "top-0 sm:items-end",
  "bottom-left": "bottom-0 sm:items-start",
  "bottom-center": "bottom-0",
  "bottom-right": "bottom-0 sm:items-end",
};

/**
 * Mount once (admin layout). Messages are announced politely to screen
 * readers, and hovering or focusing them stops the clock so there is time to
 * read or press the action.
 */
export function Toaster() {
  const { items, position } = useSyncExternalStore(
    subscribeToToasts,
    toastItems,
    toastItems,
  );
  const top = position.startsWith("top");
  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      data-toasts={top ? "top" : "bottom"}
      onPointerEnter={pauseToasts}
      onPointerLeave={resumeToasts}
      onFocus={pauseToasts}
      onBlur={resumeToasts}
      className={cn(
        "pointer-events-none fixed inset-x-0 z-[60] flex flex-col items-center gap-2 p-4 sm:p-6",
        POSITIONS[position],
      )}
    >
      {items.map((item) => {
        const Icon = item.tone === "loading" ? null : ICONS[item.tone];
        return (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-border-strong bg-popover p-4 text-sm text-popover-foreground shadow-card motion-safe:animate-in motion-safe:fade-in",
              top
                ? "motion-safe:slide-in-from-top-2"
                : "motion-safe:slide-in-from-bottom-2",
            )}
          >
            {Icon ? (
              <Icon
                aria-hidden="true"
                className={cn(
                  "mt-0.5 size-[1.1rem] shrink-0",
                  TONES[item.tone],
                )}
              />
            ) : (
              <Spinner className={cn("mt-0.5 shrink-0", TONES[item.tone])} />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-1 leading-snug">
              <p>{item.message}</p>
              {item.description ? (
                <p className="text-muted-foreground">{item.description}</p>
              ) : null}
              {item.action ? (
                <button
                  type="button"
                  onClick={() => {
                    item.action?.onClick();
                    dismissToast(item.id);
                  }}
                  className="mt-1 w-fit cursor-pointer rounded font-semibold text-primary-strong underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {item.action.label}
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => {
                dismissToast(item.id);
              }}
              aria-label="Dismiss notification"
              className="-m-1 grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
