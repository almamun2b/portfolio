// How a <DataTable> looks below `lg`: the same table, laid out by CSS as one
// card per row. A row is a grid of three columns (tick box or handle, title,
// actions), and every other cell takes a line of its own: name, then value.

/** The header row: the sort links side by side. The other headers stay for screen readers. */
export const CARD_HEAD =
  "max-lg:relative max-lg:flex max-lg:flex-wrap max-lg:items-center max-lg:gap-x-4 max-lg:px-4 max-lg:py-2";

export const SORT_CHIP =
  "max-lg:h-auto max-lg:p-0 max-lg:[&>a]:mx-0 max-lg:[&>a]:px-0 max-lg:[&>a]:py-2";

/** Covers the line under the last cards with the one above the page links. */
export const CARDS = "max-lg:-mb-px max-lg:grid max-lg:divide-y-0";

export const CARD_ROW =
  "max-lg:grid max-lg:min-w-0 max-lg:grid-cols-[auto_minmax(0,1fr)_auto] max-lg:content-start max-lg:gap-y-2 max-lg:border-b max-lg:border-border max-lg:p-4";

export const CARD_LEAD =
  "max-lg:col-start-1 max-lg:row-start-1 max-lg:w-auto max-lg:self-start max-lg:p-0 max-lg:pr-3";

// Long text takes a second line instead of being cut off. Also in the table of
// a small laptop, where one-line cells would push the last columns out of sight.
const WRAP =
  "max-xl:[&_.truncate]:max-w-none max-xl:[&_.truncate]:wrap-anywhere max-xl:[&_.truncate]:whitespace-normal";

export const CARD_TITLE = `lg:max-xl:min-w-44 max-lg:col-start-2 max-lg:row-start-1 max-lg:self-center max-lg:p-0 ${WRAP}`;

export const CARD_ACTIONS =
  "max-lg:col-start-3 max-lg:row-start-1 max-lg:self-start max-lg:p-0 max-lg:pl-3";

export const CARD_FIELD = `max-lg:col-span-full max-lg:grid max-lg:grid-cols-[6.5rem_minmax(0,1fr)] max-lg:items-baseline max-lg:p-0 max-lg:text-left ${WRAP}`;
