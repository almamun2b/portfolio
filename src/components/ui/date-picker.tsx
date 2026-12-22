"use client";

import { cn } from "cn";
import { format } from "date-fns";
import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Eraser,
} from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import type { Matcher } from "react-day-picker";
import {
  clampRange,
  isDayAllowed,
  parseDay,
  parseTime,
  rangePresets,
  toDay,
  toTime,
  type DayRange,
} from "@/lib/date-value";
import { FormValue } from "./_internal/form-value";
import { controlVariants, type ControlProps } from "./_internal/sizes";
import { useControllableState } from "./_internal/use-controllable-state";
import { Button, IconButton } from "./button";
import { Calendar } from "./calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  usePopoverContext,
} from "./popover";
import { TimePicker } from "./time-picker";

// Pickers on a button and a popover calendar. Values are the same text the
// native inputs use (see src/lib/date-value.ts), so <Input type="date"> and
// <DatePicker> can replace each other.

export type { DayRange };

interface PickerProps extends ControlProps {
  label: string;
  placeholder?: string;
  /** First and last day that can be chosen, "yyyy-MM-dd". */
  min?: string;
  max?: string;
  /** Extra days that can't be chosen, e.g. `{ dayOfWeek: [0, 6] }`. */
  disabledDays?: Matcher | Matcher[];
}

const GRID_DAY = '[role="grid"] button[tabindex="0"]';

/** Our limits in the calendar library's own terms. */
function limits({
  min,
  max,
  disabledDays = [],
}: Pick<PickerProps, "min" | "max" | "disabledDays">) {
  const from = parseDay(min);
  const to = parseDay(max);
  return {
    disabled: [
      ...(from ? [{ before: from }] : []),
      ...(to ? [{ after: to }] : []),
      ...(Array.isArray(disabledDays) ? disabledDays : [disabledDays]),
    ],
    ...(from ? { startMonth: from } : {}),
    ...(to ? { endMonth: to } : {}),
  };
}

function PickerButton({
  label,
  text,
  placeholder,
  icon,
  size,
  id,
  disabled,
  className,
  children,
  ...aria
}: ControlProps & {
  label: string;
  text: string;
  placeholder: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cn("w-full", className)}>
      <Popover align="start">
        <PopoverTrigger className="w-full">
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-label={`${label}: ${text || "not set"}`}
            {...aria}
            className={cn(
              controlVariants({ size }),
              "flex cursor-pointer items-center gap-2.5 text-left [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground",
            )}
          >
            {icon}
            <span className={cn("truncate", !text && "text-muted-foreground")}>
              {text || placeholder}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={label}
          initialFocus={GRID_DAY}
          className="max-h-[calc(100dvh-1rem)] overflow-y-auto"
        >
          {children}
        </PopoverContent>
      </Popover>
    </div>
  );
}

const Footer = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-2.5">
    {children}
  </div>
);

function DayPanel({
  value,
  onPick,
  ...rest
}: Pick<PickerProps, "min" | "max" | "disabledDays" | "size"> & {
  value: string;
  onPick: (day: string) => void;
}) {
  const { setOpen } = usePopoverContext();
  const today = toDay(new Date());
  const pick = (day: string) => {
    onPick(day);
    setOpen(false);
  };
  const selected = parseDay(value);
  return (
    <>
      <Calendar
        mode="single"
        size={rest.size}
        selected={selected}
        defaultMonth={selected ?? parseDay(rest.max)}
        onSelect={(date) => {
          if (date) pick(toDay(date));
          else setOpen(false);
        }}
        {...limits(rest)}
      />
      <Footer>
        <Button
          size="xs"
          variant="ghost"
          disabled={!value}
          onClick={() => {
            pick("");
          }}
        >
          Clear
        </Button>
        <Button
          size="xs"
          variant="soft"
          // "Today" obeys the limits like every other day.
          disabled={!isDayAllowed(today, rest)}
          onClick={() => {
            pick(today);
          }}
        >
          Today
        </Button>
      </Footer>
    </>
  );
}

/** One day, as "yyyy-MM-dd" (empty for none). */
export function DatePicker({
  value: controlled,
  defaultValue = "",
  onValueChange,
  placeholder = "Pick a date",
  name,
  min,
  max,
  disabledDays,
  ...control
}: PickerProps & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (day: string) => void;
}) {
  const [value, setValue] = useControllableState({
    value: controlled,
    defaultValue,
    onChange: onValueChange,
  });
  const date = parseDay(value);
  return (
    <>
      <PickerButton
        {...control}
        placeholder={placeholder}
        text={date ? format(date, "d MMM yyyy") : ""}
        icon={<CalendarDays aria-hidden="true" />}
      >
        <DayPanel
          value={value}
          onPick={setValue}
          size={control.size}
          {...{ min, max, disabledDays }}
        />
      </PickerButton>
      <FormValue
        name={name}
        values={[value]}
        disabled={control.disabled}
        onReset={() => {
          setValue(defaultValue);
        }}
      />
    </>
  );
}

const twoMonths = "(min-width: 40rem)";
const useWide = () =>
  useSyncExternalStore(
    (listener) => {
      const query = window.matchMedia(twoMonths);
      query.addEventListener("change", listener);
      return () => {
        query.removeEventListener("change", listener);
      };
    },
    () => window.matchMedia(twoMonths).matches,
    () => false,
  );

function RangePanel({
  value,
  onChange,
  presets,
  ...rest
}: Pick<PickerProps, "min" | "max" | "disabledDays" | "size"> & {
  value: DayRange | null;
  onChange: (range: DayRange | null) => void;
  presets: boolean;
}) {
  const { setOpen } = usePopoverContext();
  const wide = useWide();
  // The first press sets a start with no end yet; only a full range is a value.
  const [draft, setDraft] = useState<{ from?: string; to?: string }>(
    value ?? {},
  );
  const from = parseDay(draft.from);
  const to = parseDay(draft.to);
  return (
    <>
      <div className="flex flex-col sm:flex-row">
        {presets ? (
          <div
            role="group"
            aria-label="Quick ranges"
            className="flex flex-wrap gap-1 border-b border-border p-3 sm:w-36 sm:flex-col sm:flex-nowrap sm:border-r sm:border-b-0"
          >
            {rangePresets(new Date()).map((preset) => {
              const range = clampRange(preset.range, rest);
              return (
                <Button
                  key={preset.label}
                  size="xs"
                  variant="ghost"
                  className="sm:justify-start"
                  disabled={!range}
                  onClick={() => {
                    onChange(range);
                    setOpen(false);
                  }}
                >
                  {preset.label}
                </Button>
              );
            })}
          </div>
        ) : null}
        <Calendar
          mode="range"
          size={rest.size}
          numberOfMonths={wide ? 2 : 1}
          selected={{ from, to }}
          defaultMonth={from ?? parseDay(rest.max)}
          onSelect={(_, day) => {
            const picked = toDay(day);
            // A new range starts on the third press, so an end can always be
            // corrected by starting over.
            if (!draft.from || draft.to) setDraft({ from: picked });
            else {
              const [start, end] = [draft.from, picked].sort();
              const range = { from: start ?? picked, to: end ?? picked };
              setDraft(range);
              onChange(range);
            }
          }}
          {...limits(rest)}
        />
      </div>
      <Footer>
        <Button
          size="xs"
          variant="ghost"
          disabled={!draft.from}
          onClick={() => {
            setDraft({});
            onChange(null);
          }}
        >
          Clear
        </Button>
        <span role="status" className="text-xs text-muted-foreground">
          {draft.from && !draft.to ? "Now pick the last day" : ""}
        </span>
        <Button
          size="xs"
          disabled={!draft.to}
          onClick={() => {
            setOpen(false);
          }}
        >
          Done
        </Button>
      </Footer>
    </>
  );
}

/**
 * First and last day. Submits `<name>From` and `<name>To`. `presets` adds
 * quick ranges such as "Last 7 days", cut to `min`/`max`.
 */
export function DateRangePicker({
  value: controlled,
  defaultValue = null,
  onValueChange,
  placeholder = "Pick a range",
  presets = false,
  name,
  min,
  max,
  disabledDays,
  ...control
}: PickerProps & {
  value?: DayRange | null;
  defaultValue?: DayRange | null;
  onValueChange?: (range: DayRange | null) => void;
  presets?: boolean;
}) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled === undefined ? inner : controlled;
  const setValue = (next: DayRange | null) => {
    if (controlled === undefined) setInner(next);
    onValueChange?.(next);
  };
  const from = parseDay(value?.from);
  const to = parseDay(value?.to);
  return (
    <>
      <PickerButton
        {...control}
        placeholder={placeholder}
        text={
          from && to
            ? `${format(from, "d MMM yyyy")} – ${format(to, "d MMM yyyy")}`
            : ""
        }
        icon={<CalendarRange aria-hidden="true" />}
      >
        <RangePanel
          value={value}
          onChange={setValue}
          presets={presets}
          size={control.size}
          {...{ min, max, disabledDays }}
        />
      </PickerButton>
      {name ? (
        <>
          <FormValue
            name={`${name}From`}
            values={[value?.from ?? ""]}
            disabled={control.disabled}
            onReset={() => {
              setValue(defaultValue);
            }}
          />
          <FormValue
            name={`${name}To`}
            values={[value?.to ?? ""]}
            disabled={control.disabled}
          />
        </>
      ) : null}
    </>
  );
}

/** A day and a time, as "yyyy-MM-ddTHH:mm" in the visitor's own time zone. */
export function DateTimePicker({
  value: controlled,
  defaultValue = "",
  onValueChange,
  placeholder = "Pick a date and time",
  hour12 = true,
  minuteStep = 5,
  name,
  min,
  max,
  disabledDays,
  ...control
}: PickerProps & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  hour12?: boolean;
  minuteStep?: number;
}) {
  const [value, setValue] = useControllableState({
    value: controlled,
    defaultValue,
    onChange: onValueChange,
  });
  const [day = "", time = ""] = value.split("T");
  const date = parseDay(day);
  const clock = parseTime(time);
  const text =
    date && clock
      ? format(
          new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
            clock.hour,
            clock.minute,
          ),
          hour12 ? "d MMM yyyy, h:mm a" : "d MMM yyyy, HH:mm",
        )
      : "";
  return (
    <>
      <PickerButton
        {...control}
        placeholder={placeholder}
        text={text}
        icon={<CalendarClock aria-hidden="true" />}
      >
        <Calendar
          mode="single"
          size={control.size}
          selected={date}
          defaultMonth={date ?? parseDay(max)}
          onSelect={(next) => {
            if (next) setValue(`${toDay(next)}T${time || toTime(9, 0)}`);
          }}
          {...limits({ min, max, disabledDays })}
        />
        <Footer>
          <TimePicker
            label="Time"
            size="xs"
            hour12={hour12}
            minuteStep={minuteStep}
            disabled={!date}
            value={time}
            onValueChange={(next) => {
              setValue(`${day}T${next}`);
            }}
          />
          {/* An icon, so the row is no wider than the calendar above it. */}
          <IconButton
            size="icon-xs"
            label="Clear"
            title="Clear"
            disabled={!value}
            onClick={() => {
              setValue("");
            }}
          >
            <Eraser aria-hidden="true" />
          </IconButton>
        </Footer>
      </PickerButton>
      <FormValue
        name={name}
        values={[value]}
        disabled={control.disabled}
        onReset={() => {
          setValue(defaultValue);
        }}
      />
    </>
  );
}
