import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { controlVariants, type ControlSize } from "./_internal/sizes";

/**
 * Native <select> in the field style: full keyboard and mobile-picker support,
 * and it works without JS. For chips, icons or search use <SelectMenu> or
 * <Combobox>.
 */
export function Select({
  className,
  size = "md",
  children,
  ...props
}: Omit<ComponentProps<"select">, "size"> & { size?: ControlSize }) {
  return (
    <span className="relative inline-flex w-full">
      <select
        className={cn(
          controlVariants({ size }),
          "cursor-pointer appearance-none py-0 pr-9",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  );
}
