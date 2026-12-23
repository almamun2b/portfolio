"use client";

import { cn } from "cn";
import { Check, Minus } from "lucide-react";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { BOX_SIZE, type ControlSize } from "./_internal/sizes";

/**
 * A drawn checkbox over a real `<input type="checkbox">`, so the keyboard,
 * forms and screen readers get the native control. `indeterminate` shows a
 * dash ("some of these"); pressing it checks the box, as the browser does.
 */
export function Checkbox({
  size = "md",
  indeterminate = false,
  className,
  description,
  children,
  ...props
}: Omit<ComponentProps<"input">, "size" | "type"> & {
  size?: ControlSize;
  indeterminate?: boolean;
  /** A second, quieter line under the label. */
  description?: ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // `indeterminate` has no HTML attribute. The browser clears it on every
  // press, so it is set again after each render.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  });

  const box = (
    <span className={cn("relative inline-grid shrink-0", BOX_SIZE[size])}>
      <input
        ref={ref}
        type="checkbox"
        className={cn(
          "peer size-full cursor-pointer appearance-none rounded-[0.35em] border border-input bg-card transition-[background-color,border-color,box-shadow] duration-200",
          "checked:border-transparent checked:bg-gradient-button indeterminate:border-transparent indeterminate:bg-gradient-button",
          "hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "disabled:cursor-not-allowed aria-invalid:border-error",
          children ? undefined : "disabled:opacity-50",
        )}
        {...props}
      />
      <Check
        aria-hidden="true"
        strokeWidth={3.5}
        className="pointer-events-none absolute inset-0 m-auto size-[72%] scale-50 text-primary-foreground opacity-0 transition-[opacity,scale] duration-150 peer-checked:scale-100 peer-checked:opacity-100 peer-indeterminate:opacity-0"
      />
      <Minus
        aria-hidden="true"
        strokeWidth={3.5}
        className="pointer-events-none absolute inset-0 m-auto size-[72%] text-primary-foreground opacity-0 peer-indeterminate:opacity-100"
      />
    </span>
  );
  if (!children)
    return (
      <span className={cn("inline-flex align-middle", className)}>{box}</span>
    );
  return (
    <label
      className={cn(
        "flex w-fit cursor-pointer gap-2.5 text-sm has-disabled:cursor-not-allowed has-disabled:opacity-50",
        description ? "items-start" : "min-h-6 items-center",
        className,
      )}
    >
      {box}
      <span className="flex flex-col gap-0.5">
        <span className={cn(description && "leading-5 font-medium")}>
          {children}
        </span>
        {description ? (
          <span className="text-muted-foreground">{description}</span>
        ) : null}
      </span>
    </label>
  );
}
