"use client";

import { cn } from "cn";
import { parseTime, to24, toTime } from "@/lib/date-value";
import { FormValue } from "./_internal/form-value";
import type { ControlProps, ControlSize } from "./_internal/sizes";
import { useControllableState } from "./_internal/use-controllable-state";
import { SelectMenu } from "./select-menu";

/** Just wide enough for two digits, and for AM or PM, beside the arrow. */
const WIDTH: Record<ControlSize, { digits: string; period: string }> = {
  xs: { digits: "w-16 [&>button]:px-2", period: "w-17 [&>button]:px-2" },
  sm: { digits: "w-18", period: "w-20" },
  md: { digits: "w-20", period: "w-24" },
  lg: { digits: "w-21", period: "w-25" },
};

const two = (n: number) => String(n).padStart(2, "0");

/**
 * Time of day as "HH:mm" (24-hour, empty for none), chosen as hour, minute
 * and, on a 12-hour clock, AM/PM. The native one is <Input type="time">.
 */
export function TimePicker({
  label,
  value: controlled,
  defaultValue = "",
  onValueChange,
  hour12 = true,
  minuteStep = 5,
  name,
  disabled,
  size = "md",
  className,
  ...aria
}: Omit<ControlProps, "id"> & {
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (time: string) => void;
  hour12?: boolean;
  minuteStep?: number;
}) {
  const [value, setValue] = useControllableState({
    value: controlled,
    defaultValue,
    onChange: onValueChange,
  });
  const time = parseTime(value);
  const hour = time?.hour ?? 9;
  const minute = time?.minute ?? 0;
  const pm = hour >= 12;
  // A saved minute that isn't on the step stays in the list.
  const minutes = [
    ...new Set([
      ...Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) =>
        Math.min(59, i * minuteStep),
      ),
      ...(time ? [time.minute] : []),
    ]),
  ].sort((a, b) => a - b);
  const shared = { size, disabled, placeholder: "--", ...aria };
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex items-center",
        size === "xs" ? "gap-1" : "gap-1.5",
        className,
      )}
    >
      <SelectMenu
        {...shared}
        label={`${label}, hour`}
        className={WIDTH[size].digits}
        value={time ? String(hour12 ? hour % 12 || 12 : hour) : ""}
        onValueChange={(next) => {
          setValue(
            toTime(hour12 ? to24(Number(next), pm) : Number(next), minute),
          );
        }}
        options={Array.from({ length: hour12 ? 12 : 24 }, (_, i) => {
          const h = hour12 ? i + 1 : i;
          return { value: String(h), label: hour12 ? String(h) : two(h) };
        })}
      />
      <span aria-hidden="true" className="text-muted-foreground">
        :
      </span>
      <SelectMenu
        {...shared}
        label={`${label}, minute`}
        className={WIDTH[size].digits}
        value={time ? String(minute) : ""}
        onValueChange={(next) => {
          setValue(toTime(hour, Number(next)));
        }}
        options={minutes.map((m) => ({ value: String(m), label: two(m) }))}
      />
      {hour12 ? (
        <SelectMenu
          {...shared}
          label={`${label}, AM or PM`}
          className={WIDTH[size].period}
          value={time ? (pm ? "pm" : "am") : ""}
          onValueChange={(next) => {
            setValue(toTime(to24(hour % 12, next === "pm"), minute));
          }}
          options={[
            { value: "am", label: "AM" },
            { value: "pm", label: "PM" },
          ]}
        />
      ) : null}
      <FormValue
        name={name}
        values={[value]}
        disabled={disabled}
        onReset={() => {
          setValue(defaultValue);
        }}
      />
    </div>
  );
}
