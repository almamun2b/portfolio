import { Newspaper } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { Paginated, PostGroupDTO, PostSummaryDTO } from "@/lib/dto";
import { formatRelative } from "@/lib/format";
import { EDITOR_LANGUAGES, POST_LANGUAGE } from "@/lib/post-language";
import type { PostListParams } from "@/lib/schemas/posts";
import type { SearchParamsInput } from "@/lib/url-state";
import { PostRowActions } from "./post-row-actions";
import { PublishBadge } from "../../projects/_components/publish-badge";

const PATH = "/admin/blogs";

function CopyStatus({ copy }: { copy: PostSummaryDTO | undefined }) {
  if (!copy)
    return <span className="text-sm text-muted-foreground">Not written</span>;
  return <PublishBadge status={copy.status} />;
}

const columns: Column<PostGroupDTO>[] = [
  {
    id: "title",
    header: "Post",
    sortKey: "title",
    cell: ({ main, featured, slug }) => (
      <div className="min-w-0">
        <Link
          href={`/admin/blogs/${main.id}`}
          lang={POST_LANGUAGE[main.language].tag}
          className="block truncate rounded-md font-medium hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-ring"
        >
          {main.title}
        </Link>
        <span className="mt-0.5 flex min-w-0 items-center gap-2">
          <span className="truncate font-mono text-xs text-muted-foreground">
            {slug}
          </span>
          {featured ? <Badge variant="secondary">Featured</Badge> : null}
        </span>
      </div>
    ),
  },
  ...EDITOR_LANGUAGES.map((language): Column<PostGroupDTO> => ({
    id: language,
    header: POST_LANGUAGE[language].name,
    hideBelow: "sm",
    cell: ({ copies }) => <CopyStatus copy={copies[language]} />,
  })),
  {
    id: "categories",
    header: "Categories",
    hideBelow: "lg",
    cell: ({ main }) => (
      <span className="text-muted-foreground">
        {main.categories.map((c) => c.name).join(", ") || "None"}
      </span>
    ),
  },
  {
    id: "publishedAt",
    header: "Published",
    sortKey: "publishedAt",
    hideBelow: "md",
    cell: ({ main, copies }) => {
      const date = main.publishedAt ?? copies.EN?.publishedAt;
      return date ? (
        <time dateTime={date} className="text-muted-foreground">
          {formatRelative(date)}
        </time>
      ) : (
        <span className="text-muted-foreground">Not yet</span>
      );
    },
  },
  {
    id: "updatedAt",
    header: "Updated",
    sortKey: "updatedAt",
    hideBelow: "lg",
    cell: ({ main, copies }) => {
      const english = copies.EN?.updatedAt ?? main.updatedAt;
      const date = english > main.updatedAt ? english : main.updatedAt;
      return (
        <time dateTime={date} className="text-muted-foreground">
          {formatRelative(date)}
        </time>
      );
    },
  },
  {
    id: "actions",
    header: "Actions",
    srOnlyHeader: true,
    align: "right",
    cell: (group) => <PostRowActions group={group} />,
  },
];

export function PostsTable({
  data,
  params,
  searchParams,
}: {
  data: Paginated<PostGroupDTO>;
  params: PostListParams;
  searchParams: SearchParamsInput;
}) {
  const filtered =
    params.searchTerm !== "" ||
    params.status !== undefined ||
    params.categoryId !== undefined;
  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      {data.meta.total === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={filtered ? "No posts match your filters" : "No posts yet"}
          description={
            filtered
              ? "Try a different search or clear the filters."
              : "Write your first post. It stays a draft until you publish it."
          }
          action={
            <ButtonLink
              href={filtered ? PATH : "/admin/blogs/new"}
              variant="outline"
            >
              {filtered ? "Clear filters" : "New post"}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <DataTable
            caption="Blog posts"
            columns={columns}
            rows={data.data}
            getRowId={(group) => group.slug}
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
