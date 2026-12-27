import { MessagesSquare } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { ClearFilters } from "@/components/ui/clear-filters";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { QuestionDTO } from "@/lib/assistant/admin";
import { withoutMarks } from "@/lib/assistant/citations";
import type { Paginated } from "@/lib/dto";
import { formatDateTime } from "@/lib/format";
import type { QuestionListParams } from "@/lib/schemas/assistant";
import type { SearchParamsInput } from "@/lib/url-state";
import { OutcomeBadge, RatingBadge } from "./outcome-badge";

const PATH = "/admin/assistant";

/** The conversation it belongs to, at this question. */
const hrefOf = (row: QuestionDTO) =>
  `${PATH}/${row.conversationId}#${row.id}` as Route;

const columns: Column<QuestionDTO>[] = [
  {
    id: "question",
    header: "Question",
    cell: (row) => (
      <Link
        href={hrefOf(row)}
        className="line-clamp-2 max-w-sm rounded-md font-medium wrap-break-word hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-ring"
      >
        {row.question}
      </Link>
    ),
  },
  {
    id: "answer",
    header: "Answer",
    cell: (row) => (
      <span className="line-clamp-2 max-w-md wrap-break-word text-muted-foreground">
        {withoutMarks(row.answer) || "None"}
      </span>
    ),
  },
  {
    id: "outcome",
    header: "Result",
    sortKey: "outcome",
    cell: (row) => <OutcomeBadge outcome={row.outcome} />,
  },
  {
    id: "rating",
    header: "Rating",
    sortKey: "rating",
    cell: (row) =>
      row.rating === null ? (
        <span className="text-muted-foreground">None</span>
      ) : (
        <RatingBadge rating={row.rating} />
      ),
  },
  {
    id: "createdAt",
    header: "Asked",
    sortKey: "createdAt",
    cell: (row) => (
      <time dateTime={row.createdAt} className="text-muted-foreground">
        {formatDateTime(row.createdAt)}
      </time>
    ),
  },
  {
    id: "actions",
    header: "Open",
    srOnlyHeader: true,
    align: "right",
    cell: (row) => (
      <ButtonLink href={hrefOf(row)} variant="outline" size="sm">
        Open<span className="sr-only"> the conversation: {row.question}</span>
      </ButtonLink>
    ),
  },
];

export function QuestionsTable({
  data,
  params,
  searchParams,
}: {
  data: Paginated<QuestionDTO>;
  params: QuestionListParams;
  searchParams: SearchParamsInput;
}) {
  const filtered = Boolean(
    params.searchTerm || (params.outcome ?? params.rating),
  );
  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      {data.meta.total === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title={filtered ? "No questions match" : "No questions yet"}
          description={
            filtered
              ? "Try a different search or clear the filters."
              : "What visitors ask the assistant appears here. Turn it on in Settings."
          }
          action={
            filtered ? (
              <ClearFilters />
            ) : (
              <ButtonLink href="/admin/settings" variant="outline">
                Open settings
              </ButtonLink>
            )
          }
        />
      ) : (
        <>
          <DataTable
            caption="Questions"
            columns={columns}
            rows={data.data}
            getRowId={(row) => row.id}
            pathname={PATH}
            searchParams={searchParams}
            sortBy={params.sortBy}
            sortOrder={params.sortOrder}
          />
          <Pagination
            pathname={PATH}
            searchParams={searchParams}
            meta={data.meta}
          />
        </>
      )}
    </Card>
  );
}
