import { Images } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SelectAllRows, TableSelection } from "@/components/ui/table-selection";
import type { MediaDTO, Paginated } from "@/lib/dto";
import type { MediaListParams } from "@/lib/schemas/media";
import type { SearchParamsInput } from "@/lib/url-state";
import { BulkDelete } from "./bulk-delete";
import { MediaCard } from "./media-card";

const PATH = "/admin/media";

export function MediaGrid({
  data,
  params,
  searchParams,
}: {
  data: Paginated<MediaDTO>;
  params: MediaListParams;
  searchParams: SearchParamsInput;
}) {
  const filtered = Boolean(
    params.searchTerm || (params.kind ?? params.visibility),
  );
  if (data.meta.total === 0)
    return (
      <Card className="flex min-h-0 flex-1 flex-col">
        <EmptyState
          icon={Images}
          title={filtered ? "No files match" : "No files yet"}
          description={
            filtered
              ? "Try a different search or clear the filters."
              : "Files you upload here can be used in posts and projects."
          }
          action={
            filtered ? (
              <ButtonLink href={PATH} variant="outline">
                Clear filters
              </ButtonLink>
            ) : undefined
          }
        />
      </Card>
    );
  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      <TableSelection ids={data.data.map(({ id }) => id)}>
        <div className="border-b border-border-strong px-4 py-2.5">
          <SelectAllRows>Select all on this page</SelectAllRows>
        </div>
        <BulkDelete />
        {/* Only the files scroll; the page links stay at the bottom, as under a table. */}
        <ul
          aria-label="Files"
          className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-3 overflow-y-auto p-3 sm:grid-cols-3 sm:gap-4 sm:p-4 xl:grid-cols-5"
        >
          {data.data.map((media) => (
            <MediaCard key={media.id} media={media} />
          ))}
        </ul>
      </TableSelection>
      <Pagination
        pathname={PATH}
        searchParams={searchParams}
        meta={data.meta}
      />
    </Card>
  );
}
