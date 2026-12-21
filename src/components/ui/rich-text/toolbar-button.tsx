import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, Ref } from "react";

import { cn } from "cn";

export function ToolbarButton({
  icon: Icon,
  label,
  active,
  className,
  ref,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150",
        "hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:bg-border",
        "disabled:pointer-events-none disabled:opacity-40",
        active &&
          "bg-primary text-primary-foreground hover:bg-primary-strong hover:text-primary-foreground",
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}

export const ToolbarDivider = () => (
  <span
    aria-hidden="true"
    className="mx-1 h-5 w-px shrink-0 bg-border-strong"
  />
);
