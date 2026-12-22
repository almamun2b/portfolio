import { cn } from "cn";
import type { ReactNode } from "react";

/** Read-only facts about one record: name on the left, value on the right; stacked where there is no room. */
export function DescriptionList({
  items,
  className,
}: {
  items: { term: string; value: ReactNode }[];
  className?: string;
}) {
  return (
    <dl className={cn("@container divide-y divide-border text-sm", className)}>
      {items.map(({ term, value }) => (
        <div
          key={term}
          className="grid gap-0.5 py-2.5 @md:grid-cols-[10rem_minmax(0,1fr)] @md:gap-4"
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
