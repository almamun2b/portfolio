import { ChevronRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

export interface Crumb {
  label: string;
  href: string;
}

/** Trail to the current page, which is the last item. Phones show only that one. */
export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {items.map((crumb, index) =>
          index === items.length - 1 ? (
            <li key={crumb.href} className="flex min-w-0 items-center">
              <span
                aria-current="page"
                className="truncate font-medium text-foreground"
              >
                {crumb.label}
              </span>
            </li>
          ) : (
            <li
              key={crumb.href}
              className="hidden items-center gap-1.5 sm:flex"
            >
              <Link
                href={crumb.href as Route}
                className="rounded-md hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {crumb.label}
              </Link>
              <ChevronRight aria-hidden="true" className="size-3.5" />
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}
