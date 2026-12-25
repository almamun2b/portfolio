import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, Ref } from "react";

import { cn } from "cn";

import { ariaKeys, keysLabel } from "./shortcut";

export function ToolbarButton({
  icon: Icon,
  label,
  active,
  shortcut,
  color,
  className,
  children,
  ref,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  /** "Mod+B"; shown in the tooltip. */
  shortcut?: string;
  /** A line of this colour under the icon. */
  color?: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${keysLabel(shortcut)})` : label}
      aria-keyshortcuts={shortcut ? ariaKeys(shortcut) : undefined}
      aria-pressed={active}
      className={cn(
        "relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150",
        "hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:bg-border",
        "disabled:pointer-events-none disabled:opacity-40",
        active &&
          "bg-primary text-primary-foreground hover:bg-primary-strong hover:text-primary-foreground",
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {color ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-1.5 bottom-0.5 h-[3px] rounded-full border border-border"
          style={{ background: color }}
        />
      ) : null}
      {children}
    </button>
  );
}

export const ToolbarDivider = () => (
  <span
    aria-hidden="true"
    className="mx-1 h-5 w-px shrink-0 bg-border-strong"
  />
);
