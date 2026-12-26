"use client";

import { cn } from "cn";
import {
  createContext,
  use,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { SlidingIndicator, useSlidingIndicator } from "./sliding-indicator";

// WAI-ARIA tabs with automatic activation: Arrow keys move and select,
// Home/End jump to the ends, Tab leaves the list. Inactive panels stay in the
// DOM (hidden) so server-rendered content remains indexable. The selected
// pill or line slides between tabs (SlidingIndicator).

interface TabsState {
  value: string;
  select: (value: string) => void;
  baseId: string;
  variant: "pill" | "underline";
  orientation: "horizontal" | "vertical";
  size: "sm" | "md" | "lg";
}

const TabsContext = createContext<TabsState | null>(null);

function useTabs() {
  const ctx = use(TabsContext);
  if (!ctx) throw new Error("Tabs parts must be used inside <Tabs>");
  return ctx;
}

const safe = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "-");

export function Tabs({
  defaultValue,
  value: controlled,
  onValueChange,
  variant = "pill",
  orientation = "horizontal",
  size = "md",
  className,
  children,
}: {
  defaultValue: string;
  value?: string;
  onValueChange?: (value: string) => void;
  variant?: TabsState["variant"];
  /** Vertical tabs sit beside their panels from the `sm` breakpoint up. */
  orientation?: TabsState["orientation"];
  size?: TabsState["size"];
  className?: string;
  children: ReactNode;
}) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const baseId = useId();
  const value = controlled ?? uncontrolled;
  const select = (next: string) => {
    if (controlled === undefined) setUncontrolled(next);
    onValueChange?.(next);
  };
  return (
    <TabsContext value={{ value, select, baseId, variant, orientation, size }}>
      <div
        className={cn(
          orientation === "vertical" &&
            "grid gap-5 sm:grid-cols-[13rem_minmax(0,1fr)]",
          className,
        )}
      >
        {children}
      </div>
    </TabsContext>
  );
}

export function TabsList({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const { value, variant, orientation } = useTabs();
  const vertical = orientation === "vertical";
  const underline = variant === "underline";
  const listRef = useRef<HTMLDivElement>(null);
  const indicator = useSlidingIndicator(
    listRef,
    '[role="tab"][aria-selected="true"]',
    value,
  );
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]:not([disabled])',
      ),
    );
    const current = tabs.findIndex((tab) => tab === document.activeElement);
    const last = tabs.length - 1;
    const target = {
      [vertical ? "ArrowDown" : "ArrowRight"]:
        current === last ? 0 : current + 1,
      [vertical ? "ArrowUp" : "ArrowLeft"]: current <= 0 ? last : current - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    tabs[target]?.focus();
    tabs[target]?.click();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      aria-orientation={orientation}
      onKeyDown={onKeyDown}
      data-indicator={indicator.box ? "ready" : undefined}
      className={cn(
        "group/pills relative inline-flex max-w-full [scrollbar-width:none] gap-1",
        vertical
          ? "h-fit w-full flex-col"
          : "w-fit scroll-fade-x overflow-x-auto",
        underline
          ? vertical
            ? "border-l border-border-strong"
            : "border-b border-border-strong"
          : [
              "border border-border bg-muted p-1 backdrop-blur-md",
              vertical ? "rounded-3xl" : "rounded-full",
            ],
        className,
      )}
    >
      <SlidingIndicator
        state={indicator}
        className={
          underline &&
          (vertical
            ? "rounded-none border-l-2 border-primary bg-none shadow-none"
            : "rounded-none border-b-2 border-primary bg-none shadow-none")
        }
      />
      {children}
    </div>
  );
}

export function TabsTrigger({
  value,
  disabled,
  className,
  children,
}: {
  value: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const {
    value: active,
    select,
    baseId,
    variant,
    orientation,
    size,
  } = useTabs();
  const underline = variant === "underline";
  const selected = active === value;
  return (
    <button
      type="button"
      role="tab"
      disabled={disabled}
      id={`${baseId}-tab-${safe(value)}`}
      aria-controls={`${baseId}-panel-${safe(value)}`}
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      onClick={() => {
        select(value);
      }}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center gap-2 font-medium whitespace-nowrap transition-[background-color,color,box-shadow,border-color] duration-300",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45",
        // The whole bar is as tall as a button of the same size: 36, 44 or 52px.
        // A pill bar spends 10px of that on its own padding and border.
        {
          sm: "px-3 text-sm",
          md: "px-4 text-[0.95rem]",
          lg: "px-5 text-base",
        }[size],
        underline
          ? { sm: "min-h-9", md: "min-h-11", lg: "min-h-13" }[size]
          : { sm: "min-h-6.5", md: "min-h-8.5", lg: "min-h-10.5" }[size],
        underline
          ? [
              "rounded-t-lg border-transparent focus-visible:-outline-offset-2",
              orientation === "vertical"
                ? "-ml-px rounded-l-none rounded-r-lg border-l-2"
                : "-mb-px border-b-2",
              selected &&
                "border-primary text-primary-strong group-data-[indicator=ready]/pills:border-transparent",
            ]
          : "rounded-full",
        selected && !underline
          ? "bg-gradient-button text-primary-foreground shadow-button group-data-[indicator=ready]/pills:bg-none group-data-[indicator=ready]/pills:shadow-none"
          : !selected &&
              "text-muted-foreground hover:bg-primary/10 hover:text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function TabsPanel({
  value,
  className,
  children,
}: {
  value: string;
  className?: string;
  children: ReactNode;
}) {
  const { value: active, baseId } = useTabs();
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${safe(value)}`}
      aria-labelledby={`${baseId}-tab-${safe(value)}`}
      hidden={active !== value}
      tabIndex={0}
      className={cn(
        "rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        className,
      )}
    >
      {children}
    </div>
  );
}
