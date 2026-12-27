import { cn } from "cn";
import { TriangleAlert } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import {
  controlBase,
  controlVariants,
  type ControlSize,
} from "./_internal/sizes";

/** `size` is the control's height (xs 32, sm 36, md 44, lg 52px; default md), not the HTML attribute. */
export function Input({
  className,
  size = "md",
  ...props
}: Omit<ComponentProps<"input">, "size"> & { size?: ControlSize }) {
  return (
    <input className={cn(controlVariants({ size }), className)} {...props} />
  );
}

const AREA_SIZE: Record<ControlSize, string> = {
  xs: "min-h-20 rounded-xl px-2.5 py-1.5 text-xs",
  sm: "min-h-24 rounded-xl px-3 py-2 text-sm",
  md: "min-h-28 px-4 py-2.5 text-[0.95rem]",
  lg: "min-h-36 px-4 py-3 text-base",
};

export function Textarea({
  className,
  size = "md",
  autoGrow = false,
  ...props
}: ComponentProps<"textarea"> & {
  size?: ControlSize;
  /** Grow with the text, up to 24rem. Browsers without `field-sizing` keep the drag handle. */
  autoGrow?: boolean;
}) {
  return (
    <textarea
      className={cn(
        controlBase,
        AREA_SIZE[size],
        "resize-y leading-relaxed",
        autoGrow && "field-sizing-content max-h-96",
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      className={cn("text-sm font-medium text-foreground", className)}
      {...props}
    />
  );
}

/** Ids and ARIA wiring for a control inside <Field>. */
export function fieldIds(
  id: string,
  {
    hint,
    error,
    warning,
  }: { hint?: ReactNode; error?: ReactNode; warning?: ReactNode },
) {
  const describedBy = [
    hint ? `${id}-hint` : null,
    warning ? `${id}-warning` : null,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    id,
    "aria-describedby": describedBy || undefined,
    "aria-invalid": error ? true : undefined,
  } as const;
}

/**
 * Label, control, hint, and error in one stack. The control gets its ARIA
 * props from `fieldIds(id, { hint, error })` so errors are announced.
 */
export function Field({
  id,
  name,
  label,
  hint,
  warning,
  error,
  required,
  className,
  children,
}: {
  id: string;
  /** The name it is posted under; a form finds the field by it. */
  name?: string;
  label: ReactNode;
  hint?: ReactNode;
  /** Worth a second look, but it doesn't block saving. */
  warning?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div data-field={name} className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>
        {label}
        {required ? (
          <span className="text-muted-foreground"> (required)</span>
        ) : null}
      </Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {warning ? (
        <p
          id={`${id}-warning`}
          className="flex items-start gap-1.5 text-sm font-medium text-warning"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          {warning}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
