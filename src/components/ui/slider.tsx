"use client";

import { cn } from "cn";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { FormValue } from "./_internal/form-value";
import type { ControlProps, ControlSize } from "./_internal/sizes";
import { useControllableState } from "./_internal/use-controllable-state";

const SIZE: Record<
  ControlSize,
  { area: string; track: string; thumb: string }
> = {
  xs: { area: "h-6", track: "h-1", thumb: "size-3.5" },
  sm: { area: "h-6", track: "h-1", thumb: "size-4" },
  md: { area: "h-7", track: "h-1.5", thumb: "size-5" },
  lg: { area: "h-8", track: "h-2", thumb: "size-6" },
};

/** Snaps to the step grid without floating-point dust (0.1 + 0.2). */
export function snapToStep(
  raw: number,
  min: number,
  max: number,
  step: number,
) {
  const decimals = Math.max(
    ...[step, min].map((n) => (String(n).split(".")[1] ?? "").length),
  );
  const snapped = Math.round((raw - min) / step) * step + min;
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(decimals));
}

/**
 * Slider with one thumb, or two for a range (pass two values). Arrow keys
 * step, Page Up/Down jump a tenth, Home/End go to the ends. The native one is
 * <NativeRange>.
 */
export function Slider({
  label,
  value,
  defaultValue = [0],
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  format = String,
  name,
  disabled,
  size = "md",
  className,
}: Omit<ControlProps, "id"> & {
  label: string;
  /** One value for a single thumb, two for a range. */
  value?: number[];
  defaultValue?: number[];
  onValueChange?: (value: number[]) => void;
  min?: number;
  max?: number;
  step?: number;
  /** How a value is read out, e.g. `(v) => `${v}%``. */
  format?: (value: number) => string;
}) {
  const [values, setValues] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const area = useRef<HTMLDivElement>(null);
  const dragging = useRef(0);
  const look = SIZE[size];
  const percent = (v: number) => ((v - min) / (max - min)) * 100;

  const update = (index: number, raw: number) => {
    const low = values[index - 1] ?? min;
    const high = values[index + 1] ?? max;
    const next = Math.min(high, Math.max(low, snapToStep(raw, min, max, step)));
    if (next !== values[index])
      setValues(values.map((v, i) => (i === index ? next : v)));
  };
  const valueAt = (event: PointerEvent) => {
    const rect = area.current?.getBoundingClientRect();
    if (!rect) return min;
    return min + ((event.clientX - rect.left) / rect.width) * (max - min);
  };
  const grab = (index: number) => {
    dragging.current = index;
    area.current
      ?.querySelectorAll<HTMLElement>('[role="slider"]')
      [index]?.focus();
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    event.preventDefault();
    const raw = valueAt(event);
    // The nearest thumb; with both on one spot, the side of the press decides.
    const nearest = values.reduce((best, v, i) => {
      const distance = Math.abs(v - raw);
      const closest = Math.abs((values[best] ?? 0) - raw);
      return distance < closest || (distance === closest && raw > v) ? i : best;
    }, 0);
    event.currentTarget.setPointerCapture(event.pointerId);
    grab(nearest);
    update(nearest, raw);
  };

  const onKeyDown = (index: number) => (event: KeyboardEvent) => {
    const now = values[index] ?? min;
    const page = Math.max(step, (max - min) / 10);
    const next = {
      ArrowRight: now + step,
      ArrowUp: now + step,
      ArrowLeft: now - step,
      ArrowDown: now - step,
      PageUp: now + page,
      PageDown: now - page,
      Home: min,
      End: max,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    update(index, next);
  };

  const from = values.length > 1 ? percent(values[0] ?? min) : 0;
  const to = percent(values.at(-1) ?? min);
  return (
    <div
      ref={area}
      onPointerDown={onPointerDown}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          update(dragging.current, valueAt(event));
      }}
      className={cn(
        "relative flex w-full cursor-pointer touch-none items-center",
        look.area,
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-full bg-border-strong",
          look.track,
        )}
      >
        <div
          className="absolute inset-y-0 bg-gradient-brand"
          style={{ left: `${String(from)}%`, width: `${String(to - from)}%` }}
        />
      </div>
      {values.map((v, index) => (
        <div
          key={index}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={
            values.length > 1
              ? `${label}, ${index === 0 ? "from" : "to"}`
              : label
          }
          aria-valuemin={index === 0 ? min : (values[index - 1] ?? min)}
          aria-valuemax={values[index + 1] ?? max}
          aria-valuenow={v}
          aria-valuetext={format(v)}
          aria-disabled={disabled}
          onKeyDown={onKeyDown(index)}
          className={cn(
            "absolute -translate-x-1/2 rounded-full border-2 border-primary bg-foreground shadow-card transition-shadow light:bg-card-solid",
            "hover:shadow-[0_0_0_6px_color-mix(in_srgb,var(--primary)_18%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            look.thumb,
          )}
          style={{ left: `${String(percent(v))}%` }}
        />
      ))}
      <FormValue
        name={name}
        values={values.map(String)}
        disabled={disabled}
        onReset={() => {
          setValues(defaultValue);
        }}
      />
    </div>
  );
}
