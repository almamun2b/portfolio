import { Check } from "lucide-react";
import { cn } from "cn";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { keysLabel } from "./shortcut";
import type { ToolOption } from "./toolbar-items";

/** The choices of one tool as menu rows; used behind ▾ and inside the `+` menu. */
export function OptionRows({
  options,
  inset = false,
}: {
  options: ToolOption[];
  /** Moved in, under the row that opened them. */
  inset?: boolean;
}) {
  // "i, ii, iii" needs a column of its own; a bullet stands right beside its name.
  const wide = options.some(({ sample = "" }) => sample.length > 1);
  return options.map((option) => (
    <DropdownMenuItem
      key={option.id}
      disabled={option.disabled}
      aria-current={option.active ? true : undefined}
      className={cn(
        option.active && "bg-muted font-semibold text-primary-strong",
        inset && "pl-9",
      )}
      icon={option.icon ? <option.icon aria-hidden="true" /> : undefined}
      // After the menu has handed focus back to its button, so the editor gets it.
      onClick={() => requestAnimationFrame(option.run)}
    >
      {option.sample ? (
        <span
          aria-hidden="true"
          className={cn(
            "shrink-0 text-muted-foreground",
            wide ? "w-14" : "w-4 text-center",
          )}
        >
          {option.sample}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">{option.label}</span>
      {option.shortcut ? (
        <kbd
          aria-hidden="true"
          className="font-sans text-xs font-normal text-muted-foreground"
        >
          {keysLabel(option.shortcut)}
        </kbd>
      ) : null}
      {option.active ? (
        <Check aria-hidden="true" className="text-primary" />
      ) : null}
    </DropdownMenuItem>
  ));
}
