import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import type { ControlSize } from "./_internal/sizes";

const TRACK: Record<ControlSize, string> = {
  xs: "h-4 w-7",
  sm: "h-5 w-9",
  md: "h-6 w-11",
  lg: "h-7 w-13",
};

const THUMB: Record<ControlSize, string> = {
  xs: "size-3",
  sm: "size-4",
  md: "size-5",
  lg: "size-6",
};

/**
 * On/off setting that applies at once: a real checkbox with `role="switch"`.
 * For a choice that is saved with a form, use a checkbox.
 */
export function Switch({
  size = "md",
  className,
  description,
  children,
  ...props
}: Omit<ComponentProps<"input">, "size" | "type" | "role"> & {
  size?: ControlSize;
  description?: ReactNode;
}) {
  const control = (
    <span
      className={cn("relative inline-flex shrink-0 items-center", TRACK[size])}
    >
      <input
        type="checkbox"
        role="switch"
        className={cn(
          "peer size-full cursor-pointer appearance-none rounded-full border border-input bg-muted transition-[background-color,border-color] duration-200",
          "checked:border-transparent checked:bg-gradient-button hover:border-primary",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed",
          children ? undefined : "disabled:opacity-50",
        )}
        {...props}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-0.5 rounded-full bg-muted-foreground transition-[translate,background-color] duration-300 ease-spring peer-checked:translate-x-full peer-checked:bg-primary-foreground",
          THUMB[size],
        )}
      />
    </span>
  );
  if (!children)
    return <span className={cn("inline-flex", className)}>{control}</span>;
  return (
    <label
      className={cn(
        "flex w-fit cursor-pointer items-start gap-3 text-sm has-disabled:cursor-not-allowed has-disabled:opacity-50",
        className,
      )}
    >
      {control}
      <span className="flex flex-col gap-0.5">
        <span className="leading-6 font-medium">{children}</span>
        {description ? (
          <span className="text-muted-foreground">{description}</span>
        ) : null}
      </span>
    </label>
  );
}
