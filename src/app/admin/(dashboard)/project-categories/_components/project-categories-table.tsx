import { FolderTree } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { Paginated, ProjectCategoryDTO } from "@/lib/dto";
import type { ProjectCategoryListParams } from "@/lib/schemas/project-categories";
import { reorderOffReason } from "@/lib/reorder";
import type { SearchParamsInput } from "@/lib/url-state";
import { reorderProjectCategoriesAction } from "@/server/modules/project-categories/project-categories.actions";
import { AddProjectCategoryButton } from "./add-project-category-button";
import { ProjectCategoryRowActions } from "./project-category-row-actions";

const PATH = "/admin/project-categories";

const columns: Column<ProjectCategoryDTO>[] = [
  {
    id: "name",
    header: "Project category",
    sortKey: "name",
    cell: (c) => (
      <div className="min-w-0">
        <span className="block truncate font-medium">{c.name}</span>
        <span className="block truncate font-mono text-xs text-muted-foreground">
          {c.slug}
        </span>
      </div>
    ),
  },
  {
    id: "projects",
    header: "Projects",
    hideBelow: "sm",
    cell: (c) => <span className="tabular-nums">{c.projectCount}</span>,
  },
  {
    id: "sortOrder",
    header: "Order",
    sortKey: "sortOrder",
    hideBelow: "md",
    cell: (c) => <span className="tabular-nums">{c.sortOrder}</span>,
  },
  {
    id: "actions",
    header: "Actions",
    srOnlyHeader: true,
    align: "right",
    cell: (c) => <ProjectCategoryRowActions category={c} />,
  },
];

export function ProjectCategoriesTable({
  data,
  params,
  searchParams,
}: {
  data: Paginated<ProjectCategoryDTO>;
  params: ProjectCategoryListParams;
  searchParams: SearchParamsInput;
}) {
  const filtered = Boolean(params.searchTerm);
  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      {data.meta.total === 0 ? (
        <EmptyState
          icon={FolderTree}
          title={
            filtered
              ? "No project categories match"
              : "No project categories yet"
          }
          description={
            filtered
              ? "Try a different search."
              : "Add a project category, then assign it to projects."
          }
          action={
            filtered ? (
              <ButtonLink href={PATH} variant="outline">
                Clear search
              </ButtonLink>
            ) : (
              <AddProjectCategoryButton />
            )
          }
        />
      ) : (
        <>
          <DataTable
            caption="Project categories"
            columns={columns}
            rows={data.data}
            getRowId={(c) => c.id}
            pathname={PATH}
            searchParams={searchParams}
            sortBy={params.sortBy}
            sortOrder={params.sortOrder}
            reorder={{
              action: reorderProjectCategoriesAction,
              getLabel: (c) => c.name,
              off: reorderOffReason(params),
            }}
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
