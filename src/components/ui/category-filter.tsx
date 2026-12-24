"use client";

import { cn } from "cn";
import type { Route } from "next";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import {
  SlidingIndicator,
  useSlidingIndicator,
} from "@/components/ui/sliding-indicator";
import { FILTER_STYLE_ID } from "./category-filter-init";

export type CategoryFilterValue = string;
type Counts = Record<CategoryFilterValue, number>;

export interface FilterCategory {
  slug: string;
  name: string;
}

interface FilterBaseProps {
  /** id of the server-rendered list the filter shows and hides items in. */
  listId: string;
  /** Path of the unfiltered list, e.g. "/projects". */
  basePath: string;
  /** Query param that holds the active category slug. */
  param: string;
  /** Accessible name of the filter navigation. */
  navLabel: string;
  /** Label of the "show everything" option. */
  allLabel: string;
  /** Item noun for the live-count sentence ("project"/"projects"). */
  noun: { singular: string; plural: string };
  categories: FilterCategory[];
  /** Number of pages per category, and in `all`, for a list with pages. */
  pages?: Record<CategoryFilterValue, number>;
}

/** The part of the list the address asks for (?category=&page=). */
export function useListView({
  param,
  categories,
  pages,
}: Pick<FilterBaseProps, "param" | "categories" | "pages">) {
  const params = useSearchParams();
  const category = params.get(param);
  const active: CategoryFilterValue =
    category && categories.some((c) => c.slug === category) ? category : "all";
  const pageCount = pages?.[active] ?? 1;
  const asked = Number(params.get("page") ?? 1);
  const page = Number.isInteger(asked)
    ? Math.min(Math.max(asked, 1), pageCount)
    : 1;
  return { active, page, pageCount };
}

/** An item says where it belongs: in pages (`data-pages`) or in categories. */
function belongs(item: HTMLElement, active: CategoryFilterValue, page: number) {
  const { pages, categories } = item.dataset;
  if (pages !== undefined)
    return pages.split(" ").includes(`${active}-${String(page)}`);
  return active === "all" || (categories?.split(" ") ?? []).includes(active);
}

/**
 * Category filter driven by the URL (?category=), so every filtered view is
 * shareable and reachable by agents. Items are rendered once on the server;
 * this only sets `data-filter` on their list and hides the items that aren't in
 * the active category, or on the current page of it.
 */
export function CategoryFilter({
  counts,
  categories,
  ...base
}: FilterBaseProps & { counts: Counts }) {
  const { active, page, pageCount } = useListView({ ...base, categories });

  // Before paint, so a link to a category never shows the full list first.
  useLayoutEffect(() => {
    const list = document.getElementById(base.listId);
    if (!list) return;
    list.dataset.filter = active;
    if (list.dataset.paged !== undefined) list.dataset.paged = "ready";
    for (const item of list.children as HTMLCollectionOf<HTMLElement>) {
      item.hidden = !belongs(item, active, page);
    }
    // From here on the items are hidden one by one, above.
    document.getElementById(FILTER_STYLE_ID)?.remove();
    delete document.documentElement.dataset.listView;
  }, [active, page, base.listId]);

  return (
    <>
      <CategoryFilterNav
        {...base}
        categories={categories}
        active={active}
        counts={counts}
      />
      <p className="sr-only" aria-live="polite">
        Showing {counts[active] ?? 0}{" "}
        {counts[active] === 1 ? base.noun.singular : base.noun.plural}
        {pageCount > 1
          ? `, page ${String(page)} of ${String(pageCount)}`
          : null}
      </p>
    </>
  );
}

/**
 * It's a set of links, not tabs: each option is a navigation. The active
 * pill slides between options.
 */
export function CategoryFilterNav({
  active,
  counts,
  categories,
  basePath,
  param,
  navLabel,
  allLabel,
}: FilterBaseProps & { active: CategoryFilterValue; counts: Counts }) {
  const labels = new Map(categories.map((c) => [c.slug, c.name]));
  const filters: CategoryFilterValue[] = [
    "all",
    ...categories.map((c) => c.slug),
  ];
  const listRef = useRef<HTMLElement>(null);
  const indicator = useSlidingIndicator(
    listRef,
    'a[aria-current="page"]',
    active,
  );

  return (
    <nav
      ref={listRef}
      aria-label={navLabel}
      data-indicator={indicator.box ? "ready" : undefined}
      className="group/pills relative w-fit max-w-full rounded-3xl border border-border glass p-1 sm:rounded-full"
    >
      <SlidingIndicator state={indicator} />
      <ul className="flex max-w-full flex-wrap gap-1">
        {filters.map((filter) => {
          const selected = filter === active;
          const href = (
            filter === "all" ? basePath : `${basePath}?${param}=${filter}`
          ) as Route;
          return (
            <li key={filter}>
              <Link
                href={href}
                scroll={false}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "relative inline-flex min-h-8 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-[background-color,color] duration-200",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  selected
                    ? "bg-gradient-button text-primary-foreground shadow-button group-data-[indicator=ready]/pills:bg-none group-data-[indicator=ready]/pills:shadow-none"
                    : "text-muted-foreground hover:bg-primary/10 hover:text-foreground",
                )}
              >
                {filter === "all" ? allLabel : (labels.get(filter) ?? filter)}
                <span
                  className={cn(
                    "rounded-full px-1.5 font-mono text-[0.7rem]",
                    selected ? "bg-white/20" : "bg-muted",
                  )}
                >
                  {counts[filter] ?? 0}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
