import type { ReactNode } from "react";
import { cn } from "cn";

/**
 * Wraps a list page's toolbar and table. Search, filters, sorting and
 * pagination are URL navigations that keep the old table on screen until the
 * server answers; any control that is navigating renders a `data-pending`
 * element (see <PendingMark> and useUrlState), and <ListBody> dims while one
 * exists. No shared client state, and the first server render shows no loader.
 */
export function ListRegion({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-list-region="true"
      className={cn("group/list flex min-h-0 flex-1 flex-col gap-6", className)}
    >
      {children}
    </div>
  );
}

export function ListBody({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 z-20 h-0.5 overflow-hidden rounded-full bg-primary/15 opacity-0 transition-opacity duration-150 group-has-[[data-pending]]/list:opacity-100"
      >
        <div className="h-full w-1/3 bg-gradient-brand motion-safe:animate-table-progress motion-reduce:w-full motion-reduce:opacity-75" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col transition-[opacity,filter] duration-150 group-has-[[data-pending]]/list:pointer-events-none group-has-[[data-pending]]/list:opacity-45 group-has-[[data-pending]]/list:grayscale-[25%]">
        {children}
      </div>
    </div>
  );
}
