import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { ClearFilters } from "@/components/ui/clear-filters";
import { FilterSelect } from "@/components/ui/filter-select";
import { ListBody, ListRegion } from "@/components/ui/list-region";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { questionListParamsSchema } from "@/lib/schemas/assistant";
import { first, firstOf, withParams } from "@/lib/url-state";
import { listQuestions } from "@/server/modules/assistant/assistant-admin.service";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { OUTCOME_LABELS } from "./_components/outcome-badge";
import { QuestionsTable } from "./_components/questions-table";

export const metadata: Metadata = { title: "Assistant" };

export default async function AssistantPage({
  searchParams,
}: PageProps<"/admin/assistant">) {
  await requireAccess("assistant");
  const query = await searchParams;
  const params = questionListParamsSchema.parse(
    firstOf(query, [
      "page",
      "limit",
      "searchTerm",
      "outcome",
      "rating",
      "sortBy",
      "sortOrder",
    ]),
  );
  const data = await listQuestions(params);
  if (data.meta.total > 0 && params.page > data.meta.totalPage) {
    redirect(
      withParams("/admin/assistant", query, {
        page: data.meta.totalPage,
      }) as Route,
    );
  }

  return (
    <ListRegion>
      <PageHeader
        title="Assistant"
        description="What visitors asked, and what they were told. A question without an answer shows what the site doesn't say yet. Conversations are deleted after 30 days."
      />
      <div className="flex flex-wrap gap-3 sm:items-center lg:flex-nowrap">
        <SearchInput
          action="/admin/assistant"
          label="Search questions"
          placeholder="Search questions and answers"
          defaultValue={params.searchTerm}
          preserve={{
            outcome: params.outcome,
            rating: params.rating,
            sortBy: first(query.sortBy),
            sortOrder: first(query.sortOrder),
            limit: first(query.limit),
          }}
        />
        <FilterSelect
          param="outcome"
          label="Filter by result"
          value={params.outcome}
          allLabel="All results"
          options={Object.entries(OUTCOME_LABELS).map(([value, label]) => ({
            value,
            label,
          }))}
        />
        <FilterSelect
          param="rating"
          label="Filter by rating"
          value={params.rating}
          allLabel="All ratings"
          options={[
            { value: "helpful", label: "Helpful" },
            { value: "not-helpful", label: "Not helpful" },
          ]}
        />
        <ClearFilters />
      </div>
      <ListBody>
        <QuestionsTable data={data} params={params} searchParams={query} />
      </ListBody>
    </ListRegion>
  );
}
