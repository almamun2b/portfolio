"use client";

import { cn } from "cn";
import {
  addMonths,
  differenceInCalendarMonths,
  format,
  setMonth,
  setYear,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createContext, use, type HTMLAttributes } from "react";
import {
  DayPicker,
  useDayPicker,
  type CalendarMonth,
  type ChevronProps,
  type DayPickerProps,
} from "react-day-picker";
import type { ControlSize } from "./_internal/sizes";
import { buttonVariants } from "./button-variants";
import { SelectMenu } from "./select-menu";

const TEXT: Record<ControlSize, string> = {
  xs: "text-xs",
  sm: "text-[0.8rem]",
  md: "text-sm",
  lg: "text-base",
};

const DAY: Record<ControlSize, string> = {
  xs: "h-7",
  sm: "h-8",
  md: "h-9",
  lg: "h-11",
};

/** Seven square days, but never narrower than the month and year menus need. */
const MONTH: Record<ControlSize, string> = {
  xs: "w-62",
  sm: "w-62",
  md: "w-63",
  lg: "w-77",
};

const PICKED =
  "[&>button]:bg-gradient-button [&>button]:font-semibold [&>button]:text-primary-foreground";

const YEARS_BACK = 100;
const YEARS_AHEAD = 10;

const CaptionContext = createContext<"dropdown" | "label">("dropdown");

/** Month and year menus that move the calendar, or just the month's name. */
function Caption({
  calendarMonth,
  displayIndex,
  className,
  ...props
}: {
  calendarMonth: CalendarMonth;
  displayIndex: number;
} & HTMLAttributes<HTMLDivElement>) {
  const layout = use(CaptionContext);
  const { goToMonth, dayPickerProps } = useDayPicker();
  const { startMonth, endMonth } = dayPickerProps;
  const shown = calendarMonth.date;
  const name = format(shown, "MMMM yyyy");

  if (layout === "label")
    return (
      <div
        className={cn("flex h-9 items-center justify-center", className)}
        {...props}
      >
        <span aria-live="polite" className="text-sm font-semibold">
          {name}
        </span>
      </div>
    );

  const inLimits = (date: Date) =>
    (!startMonth || differenceInCalendarMonths(date, startMonth) >= 0) &&
    (!endMonth || differenceInCalendarMonths(date, endMonth) <= 0);
  const now = new Date().getFullYear();
  // The shown year is always listed, even when it lies outside the limits.
  const first = Math.min(
    startMonth?.getFullYear() ?? now - YEARS_BACK,
    shown.getFullYear(),
  );
  const last = Math.max(
    endMonth?.getFullYear() ?? now + YEARS_AHEAD,
    shown.getFullYear(),
  );
  // With two months on show, each caption moves the calendar so its own month
  // stays in its place.
  const move = (date: Date) => {
    goToMonth(addMonths(date, -displayIndex));
  };
  return (
    <div
      className={cn(
        "flex h-9 items-center justify-center gap-1.5 px-10",
        className,
      )}
      {...props}
    >
      <span className="sr-only" aria-live="polite">
        {name}
      </span>
      <SelectMenu
        size="xs"
        label="Month"
        className="w-28"
        value={String(shown.getMonth())}
        onValueChange={(month) => {
          move(setMonth(shown, Number(month)));
        }}
        options={Array.from({ length: 12 }, (_, month) => ({
          value: String(month),
          label: format(new Date(2000, month, 1), "MMMM"),
          disabled: !inLimits(setMonth(shown, month)),
        }))}
      />
      <SelectMenu
        size="xs"
        label="Year"
        className="w-20"
        value={String(shown.getFullYear())}
        onValueChange={(year) => {
          const target = setYear(shown, Number(year));
          // Jumping to the first or last year can overshoot its limit month.
          move(
            inLimits(target)
              ? target
              : startMonth && target < startMonth
                ? startMonth
                : (endMonth ?? target),
          );
        }}
        options={Array.from({ length: last - first + 1 }, (_, i) => {
          const year = String(first + i);
          return { value: year, label: year };
        })}
      />
    </div>
  );
}

function Chevron({ orientation, className }: ChevronProps) {
  const Icon = orientation === "left" ? ChevronLeft : ChevronRight;
  return <Icon aria-hidden="true" className={cn("size-4", className)} />;
}

export type CalendarProps = DayPickerProps & {
  size?: ControlSize;
  caption?: "dropdown" | "label";
};

/**
 * Month grid on react-day-picker (grid roles, arrow keys, ranges, locales)
 * dressed in our tokens. `mode`, `selected`, `disabled`, `startMonth` and the
 * rest are the library's own props.
 */
export function Calendar({
  size = "md",
  caption = "dropdown",
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  const range = props.mode === "range";
  const nav = cn(
    buttonVariants({ variant: "ghost", size: "icon-xs" }),
    "absolute top-0.5 z-10",
  );
  return (
    <CaptionContext value={caption}>
      <DayPicker
        showOutsideDays={showOutsideDays}
        captionLayout="label"
        className={cn("mx-auto w-fit p-3", TEXT[size], className)}
        classNames={{
          months: "relative flex flex-col gap-5 sm:flex-row",
          month: cn("flex flex-col gap-2", MONTH[size]),
          nav: "contents",
          button_previous: cn(nav, "left-0"),
          button_next: cn(nav, "right-0"),
          month_grid: "w-full border-collapse",
          weekdays: "flex",
          weekday:
            "flex-1 py-1 text-center text-xs font-medium text-muted-foreground",
          week: "mt-1 flex",
          week_number:
            "grid w-8 place-items-center text-xs text-muted-foreground",
          day: cn("relative flex-1 p-0 text-center", DAY[size]),
          day_button:
            "inline-flex size-full items-center justify-center rounded-xl transition-colors duration-150 hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          today:
            "[&>button]:ring-1 [&>button]:ring-primary [&>button]:ring-inset",
          outside: "[&>button]:text-muted-foreground",
          disabled:
            "[&>button]:pointer-events-none [&>button]:line-through [&>button]:opacity-40",
          hidden: "invisible",
          // A range paints its own ends and middle.
          selected: range ? "" : PICKED,
          range_start: cn(PICKED, "rounded-l-xl bg-primary/15"),
          range_end: cn(PICKED, "rounded-r-xl bg-primary/15"),
          range_middle: "bg-primary/15 [&>button]:rounded-none",
          ...classNames,
        }}
        components={{ Chevron, MonthCaption: Caption }}
        {...props}
      />
    </CaptionContext>
  );
}
