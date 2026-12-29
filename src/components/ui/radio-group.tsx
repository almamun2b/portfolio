"use client";

import { cn } from "cn";
import { useId, type ReactNode } from "react";
import {
  BOX_SIZE,
  type ControlProps,
  type ControlSize,
} from "./_internal/sizes";
import { useControllableState } from "./_internal/use-controllable-state";

export interface RadioOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  /** A picture across the top of a card. */
  preview?: ReactNode;
  disabled?: boolean;
}

function Dot({ size }: { size: ControlSize }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full border border-input bg-card transition-colors",
        "peer-checked:border-transparent peer-checked:bg-gradient-button peer-hover:border-primary",
        "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
        "after:size-[42%] after:scale-0 after:rounded-full after:bg-primary-foreground after:transition-transform peer-checked:after:scale-100",
        BOX_SIZE[size],
      )}
    />
  );
}

/**
 * One choice from a few, on real radio buttons: arrow keys, forms and screen
 * readers work as the browser does it. `variant="card"` turns each option into
 * a selectable card.
 */
export function RadioGroup({
  label,
  hideLabel = false,
  options,
  value: controlled,
  defaultValue = "",
  onValueChange,
  variant = "list",
  orientation = "vertical",
  name,
  size = "md",
  disabled,
  className,
  ...aria
}: ControlProps & {
  label: ReactNode;
  hideLabel?: boolean;
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: "list" | "card";
  orientation?: "vertical" | "horizontal";
}) {
  const fallback = useId();
  const [value, setValue] = useControllableState({
    value: controlled,
    defaultValue,
    onChange: onValueChange,
  });
  const card = variant === "card";
  return (
    <fieldset
      {...aria}
      role="radiogroup"
      disabled={disabled}
      className={cn("flex min-w-0 flex-col gap-2.5", className)}
    >
      <legend
        className={cn("mb-2.5 text-sm font-medium", hideLabel && "sr-only")}
      >
        {label}
      </legend>
      <div
        className={cn(
          card
            ? options.some((option) => option.preview !== undefined)
              ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
              : "grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]"
            : orientation === "horizontal"
              ? "flex flex-wrap gap-x-6 gap-y-2"
              : "flex flex-col gap-2.5",
        )}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "relative flex cursor-pointer gap-2.5 text-sm has-disabled:cursor-not-allowed has-disabled:opacity-50",
              option.description ? "items-start" : "min-h-6 items-center",
              card &&
                "rounded-2xl border border-border-strong bg-card p-4 transition-[border-color,background-color] hover:border-primary/70 has-checked:border-primary has-checked:bg-primary/10",
              option.preview && "flex-wrap content-start",
            )}
          >
            <input
              type="radio"
              className="peer absolute size-6 cursor-[inherit] opacity-0"
              name={name ?? fallback}
              value={option.value}
              checked={value === option.value}
              disabled={option.disabled}
              onChange={() => {
                setValue(option.value);
              }}
            />
            {option.preview ? (
              <span aria-hidden="true" className="order-first w-full">
                {option.preview}
              </span>
            ) : null}
            <Dot size={size} />
            {option.icon ? (
              <span
                aria-hidden="true"
                className="text-primary-strong [&_svg]:size-5"
              >
                {option.icon}
              </span>
            ) : null}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="leading-5 font-medium">{option.label}</span>
              {option.description ? (
                <span className="text-muted-foreground">
                  {option.description}
                </span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
