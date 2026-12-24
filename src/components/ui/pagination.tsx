import { cn } from "cn";
import type { Route } from "next";
import type { PaginationMeta } from "@/lib/dto";
import type { SearchParamsInput } from "@/lib/url-state";
import { first, withParams } from "@/lib/url-state";
import { PageNav } from "./page-nav";
import { PerPageSelect } from "./per-page-select";

/** The other active query params, kept by the rows-per-page GET form. */
function otherParams(
  searchParams: SearchParamsInput,
  own: { page: string; limit: string },
) {
  return Object.fromEntries(
    Object.entries(searchParams)
      .filter(([key]) => key !== own.page && key !== own.limit)
      .map(([key, value]) => [key, first(value)]),
  );
}

/**
 * Foot of an admin table: how many rows, rows per page, and the page links
 * (PageNav). Every control is a link or a GET form, so it works without JS.
 */
export function Pagination({
  pathname,
  searchParams,
  meta,
  label,
  params = { page: "page", limit: "limit" },
  className,
}: {
  pathname: string;
  searchParams: SearchParamsInput;
  meta: PaginationMeta;
  /** Accessible name of the page links. */
  label?: string;
  /** Names in the address, for a second list on the same page. */
  params?: { page: string; limit: string };
  className?: string;
}) {
  const { page, limit, total, totalPage } = meta;
  // `page` stays as it is when this list goes by another name.
  const href = (n: number) =>
    withParams(pathname, searchParams, {
      page: first(searchParams.page),
      [params.page]: n === 1 ? undefined : n,
    }) as Route;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-3 border-t border-border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <p className="text-muted-foreground" aria-live="polite">
        Showing <data value={from}>{from}</data>–<data value={to}>{to}</data> of{" "}
        <data value={total}>{total}</data>
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <PerPageSelect
          action={pathname}
          value={limit}
          preserve={otherParams(searchParams, params)}
          params={params}
        />
        <PageNav
          variant="inline"
          label={label}
          page={page}
          pageCount={totalPage}
          href={href}
        />
      </div>
    </div>
  );
}
