import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps } from "react";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-border-strong bg-muted text-primary-strong",
        outline: "border-border-strong bg-transparent text-muted-foreground",
        secondary: "border-secondary/30 bg-secondary/10 text-secondary-strong",
        success: "border-success/30 bg-success/10 text-success",
        warning: "border-warning/30 bg-warning/10 text-warning",
        danger: "border-error/30 bg-error/10 text-error",
        solid: "border-transparent bg-gradient-button text-primary-foreground",
      },
      size: {
        sm: "h-6 px-2.5 text-xs",
        md: "h-7 px-3 text-[0.8rem]",
      },
    },
    defaultVariants: { variant: "default", size: "sm" },
  },
);

export function Badge({
  className,
  variant,
  size,
  dot = false,
  children,
  ...props
}: ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    /** A small dot in the badge's colour, before the text. */
    dot?: boolean;
  }) {
  return (
    <span
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-current"
        />
      ) : null}
      {children}
    </span>
  );
}

const PILL_TONES = {
  secondary: "border-border-strong bg-muted text-secondary-strong",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-error/30 bg-error/10 text-error",
} as const;

/** Status pill with a pulsing dot, e.g. availability. */
export function StatusPill({
  className,
  tone = "secondary",
  children,
  ...props
}: ComponentProps<"span"> & { tone?: keyof typeof PILL_TONES }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 rounded-full border px-4 py-1.5 text-[0.82rem] font-medium backdrop-blur-md",
        PILL_TONES[tone],
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full bg-current motion-safe:animate-pulse-dot"
      />
      {children}
    </span>
  );
}
