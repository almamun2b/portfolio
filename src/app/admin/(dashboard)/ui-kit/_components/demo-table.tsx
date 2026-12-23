import { SearchX } from "lucide-react";
import type { Route } from "next";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSelect } from "@/components/ui/filter-select";
import { ListBody, ListRegion } from "@/components/ui/list-region";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { TableSelection } from "@/components/ui/table-selection";
import { first, firstOf, type SearchParamsInput } from "@/lib/url-state";
import { DemoBulkActions } from "./demo-bulk-actions";
import { listDemoRows, type DemoRow } from "./demo-rows";

const PATH = "/admin/ui-kit/data";
const TONE = { Live: "success", Paused: "warning", Draft: "outline" } as const;

const columns: Column<DemoRow>[] = [
  {
    id: "name",
    header: "Name",
    sortKey: "name",
    cell: (row) => <span className="font-medium">{row.name}</span>,
  },
  {
    id: "kind",
    header: "Kind",
    sortKey: "kind",
    hideBelow: "md",
    cell: (row) => row.kind,
  },
  {
    id: "status",
    header: "Status",
    sortKey: "status",
    cell: (row) => (
      <Badge variant={TONE[row.status]} dot>
        {row.status}
      </Badge>
    ),
  },
  {
    id: "hours",
    header: "Hours",
    sortKey: "hours",
    align: "right",
    hideBelow: "sm",
    cell: (row) => <span className="tabular-nums">{row.hours}</span>,
  },
];

export function DemoTable({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  const { params, rows, meta } = listDemoRows(
    firstOf(searchParams, [
      "page",
      "limit",
      "searchTerm",
      "kind",
      "sortBy",
      "sortOrder",
    ]),
  );
  return (
    <ListRegion>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          action={PATH}
          label="Search the example rows"
          placeholder="Search by name"
          defaultValue={params.searchTerm}
          preserve={{
            kind: params.kind,
            sortBy: first(searchParams.sortBy),
            sortOrder: first(searchParams.sortOrder),
            limit: first(searchParams.limit),
          }}
        />
        <FilterSelect
          param="kind"
          label="Filter by kind"
          value={params.kind}
          allLabel="All kinds"
          options={["Website", "App", "Tool"].map((kind) => ({
            value: kind,
            label: kind,
          }))}
        />
      </div>
      <ListBody>
        <Card>
          {rows.length ? (
            <TableSelection ids={rows.map((row) => row.id)}>
              <DemoBulkActions />
              <DataTable
                caption="Example items"
                columns={columns}
                rows={rows}
                getRowId={(row) => row.id}
                getRowLabel={(row) => row.name}
                pathname={PATH}
                searchParams={searchParams}
                sortBy={params.sortBy}
                sortOrder={params.sortOrder}
              />
              <Pagination
                pathname={PATH}
                searchParams={searchParams}
                meta={meta}
              />
            </TableSelection>
          ) : (
            <EmptyState
              icon={SearchX}
              title="No items match"
              description="Try a different search or clear the filters."
              action={
                <ButtonLink href={PATH as Route} variant="outline">
                  Clear filters
                </ButtonLink>
              }
            />
          )}
        </Card>
      </ListBody>
    </ListRegion>
  );
}
