import { cn } from "cn";
import type { ReactNode } from "react";

/**
 * Read-only facts about one record: name on the left, value on the right; stacked where there is no room.
 * `dense` is for a side column: always side by side, and closer together.
 */
export function DescriptionList({
  items,
  dense = false,
  className,
}: {
  items: { term: string; value: ReactNode }[];
  dense?: boolean;
  className?: string;
}) {
  return (
    <dl className={cn("@container divide-y divide-border text-sm", className)}>
      {items.map(({ term, value }) => (
        <div
          key={term}
          className={
            dense
              ? "grid grid-cols-[7rem_minmax(0,1fr)] gap-3 py-1.5 first:pt-0 last:pb-0"
              : "grid gap-0.5 py-2.5 @md:grid-cols-[10rem_minmax(0,1fr)] @md:gap-4"
          }
        >
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="min-w-0 [overflow-wrap:anywhere]">
            {value === null || value === undefined || value === ""
              ? "Not set"
              : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
