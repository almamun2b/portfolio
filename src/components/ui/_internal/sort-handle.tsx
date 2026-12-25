import { cn } from "cn";
import { GripVertical } from "lucide-react";
import type { ComponentProps } from "react";

/** The grip that drags a row; give it `handleProps` from `useSortable`. */
export function SortHandle({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
      {...props}
    >
      <GripVertical aria-hidden="true" className="size-4" />
    </button>
  );
}
