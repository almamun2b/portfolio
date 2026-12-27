import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { ClearFilters } from "@/components/ui/clear-filters";
import { FilterSelect } from "@/components/ui/filter-select";
import { ListBody, ListRegion } from "@/components/ui/list-region";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { messageListParamsSchema } from "@/lib/schemas/messages";
import { first, firstOf, withParams } from "@/lib/url-state";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listMessages } from "@/server/modules/messages/messages.service";
import { MessagesTable } from "./_components/messages-table";

export const metadata: Metadata = { title: "Inbox" };

export default async function MessagesPage({
  searchParams,
}: PageProps<"/admin/messages">) {
  await requireAccess("messages");
  const query = await searchParams;
  const params = messageListParamsSchema.parse(
    firstOf(query, [
      "page",
      "limit",
      "searchTerm",
      "status",
      "sortBy",
      "sortOrder",
    ]),
  );
  const data = await listMessages(params);
  if (data.meta.total > 0 && params.page > data.meta.totalPage) {
    redirect(
      withParams("/admin/messages", query, {
        page: data.meta.totalPage,
      }) as Route,
    );
  }

  return (
    <ListRegion>
      <PageHeader
        title="Inbox"
        description="What visitors sent through the contact form. Reply by email, then archive what is done."
      />
      <div className="flex flex-wrap gap-3 sm:items-center lg:flex-nowrap">
        <SearchInput
          action="/admin/messages"
          label="Search messages"
          placeholder="Search by name, email, or text"
          defaultValue={params.searchTerm}
          preserve={{
            status: params.status,
            sortBy: first(query.sortBy),
            sortOrder: first(query.sortOrder),
            limit: first(query.limit),
          }}
        />
        <FilterSelect
          param="status"
          label="Filter by status"
          value={params.status}
          allLabel="All statuses"
          options={[
            { value: "NEW", label: "New" },
            { value: "READ", label: "Read" },
            { value: "ARCHIVED", label: "Archived" },
          ]}
        />
        <ClearFilters />
      </div>
      <ListBody>
        <MessagesTable data={data} params={params} searchParams={query} />
      </ListBody>
    </ListRegion>
  );
}
