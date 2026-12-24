import type { Route } from "next";
import { Card } from "@/components/ui/card";
import { PageNav } from "@/components/ui/page-nav";
import { Pagination } from "@/components/ui/pagination";
import { first, withParams, type SearchParamsInput } from "@/lib/url-state";
import { Example, KitGrid } from "./kit";

const PATH = "/admin/ui-kit/data";
const ROWS = 42;

/** A page number from the address, kept between the first page and the last. */
function numberIn(value: string | undefined, fallback: number, last: number) {
  const n = Number(value ?? fallback);
  return Number.isInteger(n) ? Math.min(Math.max(n, 1), last) : fallback;
}

/** Every pagination is the same component. Each example has its own page in the address. */
export function PaginationDemos({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  const demo = (param: string, start = 3, pageCount = 8) => ({
    page: numberIn(first(searchParams[param]), start, pageCount),
    pageCount,
    scroll: false,
    href: (n: number) =>
      withParams(PATH, searchParams, {
        page: first(searchParams.page),
        [param]: n,
      }) as Route,
  });
  const limit = numberIn(first(searchParams.footLimit), 10, 100);
  const totalPage = Math.ceil(ROWS / limit);
  return (
    <KitGrid>
      <Example
        title="Corners"
        note="The end of a public list, such as the blog. Phones get the count in place of the numbers."
        defaults="variant corners"
        wide
      >
        <PageNav {...demo("corners")} label="Example pages, corners" />
      </Example>
      <Example title="Inline" note="Arrows and numbers side by side.">
        <PageNav
          {...demo("inline")}
          variant="inline"
          label="Example pages, inline"
        />
      </Example>
      <Example title="Simple" note="Where the page numbers don't matter.">
        <PageNav
          {...demo("simple")}
          variant="simple"
          label="Example pages, simple"
        />
      </Example>
      <Example
        title="First page"
        note="Previous stays in place, but can't be used."
      >
        <PageNav
          {...demo("start", 1)}
          variant="simple"
          label="Example pages, first page"
        />
      </Example>
      <Example title="Few pages" note="Without gaps between the numbers.">
        <PageNav
          {...demo("few", 2, 3)}
          variant="inline"
          label="Example pages, few pages"
        />
      </Example>
      <Example
        title="Table foot"
        note="The row count and rows per page, with the inline links. The box around it is a Card, as in every admin table, and no part of the pagination."
        wide
      >
        <Card>
          <Pagination
            label="Example pages, table foot"
            pathname={PATH}
            searchParams={searchParams}
            params={{ page: "footPage", limit: "footLimit" }}
            meta={{
              page: numberIn(first(searchParams.footPage), 1, totalPage),
              limit,
              total: ROWS,
              totalPage,
            }}
            className="border-t-0"
          />
        </Card>
      </Example>
    </KitGrid>
  );
}
