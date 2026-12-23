import { cn } from "cn";
import { LoaderCircle } from "lucide-react";

const SIZE = {
  xs: "size-3.5",
  sm: "size-4",
  md: "size-5",
  lg: "size-8",
} as const;

/** Inline loading glyph. Pair it with text or an aria-live message. */
export function Spinner({
  size = "sm",
  className,
}: {
  size?: keyof typeof SIZE;
  className?: string;
}) {
  return (
    <LoaderCircle
      aria-hidden="true"
      className={cn(SIZE[size], "motion-safe:animate-spin", className)}
    />
  );
}

/** Centered spinner with an accessible status message, for whole-panel loads. */
export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div
      role="status"
      className="flex min-h-40 items-center justify-center gap-3 text-muted-foreground"
    >
      <Spinner size="md" className="text-primary-strong" />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

const BAR = {
  brand: "bg-gradient-brand",
  secondary: "bg-secondary-strong",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-error",
} as const;

/**
 * Progress bar. With `value` (0 to 100) it fills; without one it sweeps, for
 * work of unknown length. The native one is <NativeProgress>.
 */
export function LoadingBar({
  label,
  value,
  tone = "brand",
  size = "md",
  showValue = false,
  className,
}: {
  label: string;
  value?: number;
  tone?: keyof typeof BAR;
  size?: "sm" | "md" | "lg";
  showValue?: boolean;
  className?: string;
}) {
  const known = value !== undefined;
  const percent = known ? Math.round(Math.min(100, Math.max(0, value))) : 0;
  return (
    <div className={cn("flex w-full items-center gap-3", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={known ? 0 : undefined}
        aria-valuemax={known ? 100 : undefined}
        aria-valuenow={known ? percent : undefined}
        className={cn(
          "w-full overflow-hidden rounded-full bg-border-strong",
          { sm: "h-1", md: "h-1.5", lg: "h-2.5" }[size],
        )}
      >
        <div
          className={cn(
            "h-full rounded-full",
            BAR[tone],
            known
              ? "transition-[width] duration-300"
              : "w-2/5 animate-table-progress",
          )}
          style={known ? { width: `${String(percent)}%` } : undefined}
        />
      </div>
      {known && showValue ? (
        <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          {percent}%
        </span>
      ) : null}
    </div>
  );
}
