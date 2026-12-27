"use client";

import { cn } from "cn";
import { X } from "lucide-react";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { withoutFilters } from "@/lib/url-intent";
import { ButtonLink } from "./button-link";
import { useUrlState } from "./use-url-state";

/**
 * Takes away the search and every filter of a list at once; the order and the
 * rows per page stay. Renders nothing while nothing is filtered. A link, so it
 * works without JS too.
 */
export function ClearFilters({ className }: { className?: string }) {
  const pathname = usePathname();
  const { clearFilters, pending, current } = useUrlState();
  const { query, filtered } = withoutFilters(current.toString());
  if (!filtered) return null;
  return (
    <ButtonLink
      href={(query ? `${pathname}?${query}` : pathname) as Route}
      variant="outline"
      className={cn("shrink-0", className)}
      data-pending={pending ? "true" : undefined}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();
        // The button goes away. From the keyboard, focus moves on to the search;
        // a tap doesn't, because that would open the phone's keyboard.
        if (event.detail === 0)
          event.currentTarget
            .closest("[data-list-region]")
            ?.querySelector<HTMLElement>("[name=searchTerm]")
            ?.focus();
        clearFilters();
      }}
    >
      <X aria-hidden="true" /> Clear filters
    </ButtonLink>
  );
}
