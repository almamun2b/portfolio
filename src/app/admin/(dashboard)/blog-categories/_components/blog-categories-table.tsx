import { Tags } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { BlogCategoryDTO, Paginated } from "@/lib/dto";
import type { BlogCategoryListParams } from "@/lib/schemas/blog-categories";
import { reorderOffReason } from "@/lib/reorder";
import type { SearchParamsInput } from "@/lib/url-state";
import { reorderBlogCategoriesAction } from "@/server/modules/blog-categories/blog-categories.actions";
import { AddBlogCategoryButton } from "./add-blog-category-button";
import { BlogCategoryRowActions } from "./blog-category-row-actions";

const PATH = "/admin/blog-categories";

const columns: Column<BlogCategoryDTO>[] = [
  {
    id: "name",
    header: "Blog category",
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
    id: "posts",
    header: "Posts",
    hideBelow: "sm",
    cell: (c) => <span className="tabular-nums">{c.postCount}</span>,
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
    cell: (c) => <BlogCategoryRowActions category={c} />,
  },
];

export function BlogCategoriesTable({
  data,
  params,
  searchParams,
}: {
  data: Paginated<BlogCategoryDTO>;
  params: BlogCategoryListParams;
  searchParams: SearchParamsInput;
}) {
  const filtered = Boolean(params.searchTerm);
  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      {data.meta.total === 0 ? (
        <EmptyState
          icon={Tags}
          title={
            filtered ? "No blog categories match" : "No blog categories yet"
          }
          description={
            filtered
              ? "Try a different search."
              : "Add a blog category, then assign it to posts."
          }
          action={
            filtered ? (
              <ButtonLink href={PATH} variant="outline">
                Clear search
              </ButtonLink>
            ) : (
              <AddBlogCategoryButton />
            )
          }
        />
      ) : (
        <>
          <DataTable
            caption="Blog categories"
            columns={columns}
            rows={data.data}
            getRowId={(c) => c.id}
            pathname={PATH}
            searchParams={searchParams}
            sortBy={params.sortBy}
            sortOrder={params.sortOrder}
            reorder={{
              action: reorderBlogCategoriesAction,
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
