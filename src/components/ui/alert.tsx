import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

const alertVariants = cva(
  "flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm",
  {
    variants: {
      tone: {
        info: "border-border-strong bg-muted [&>svg]:text-secondary-strong",
        success: "border-success/35 bg-success/10 [&>svg]:text-success",
        warning: "border-warning/35 bg-warning/10 [&>svg]:text-warning",
        danger: "border-error/35 bg-error/10 [&>svg]:text-error",
      },
    },
    defaultVariants: { tone: "info" },
  },
);

const ICONS = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleX,
} as const;

/**
 * Message that stays in the page, unlike a toast. The icon carries the tone
 * next to the colour. Set `live` when it appears after an action, so it is
 * announced.
 */
export function Alert({
  tone,
  title,
  action,
  live = false,
  className,
  children,
}: VariantProps<typeof alertVariants> & {
  title?: ReactNode;
  action?: ReactNode;
  live?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const Icon = ICONS[tone ?? "info"];
  return (
    <div
      role={live ? (tone === "danger" ? "alert" : "status") : undefined}
      className={cn(alertVariants({ tone }), className)}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-[1.1rem] shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? (
          <div className={cn(title && "text-muted-foreground")}>{children}</div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
