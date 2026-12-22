import { Images } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { MediaThumb } from "@/components/media/media-thumb";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { MediaDTO, Paginated } from "@/lib/dto";
import { formatBytes } from "@/lib/files";
import { KIND_LABELS } from "@/lib/media/rules";
import type { MediaListParams } from "@/lib/schemas/media";
import type { SearchParamsInput } from "@/lib/url-state";

const PATH = "/admin/media";

/** "Image, 1200 × 800, 240 KB" */
function summary(media: MediaDTO): string {
  const pixels =
    media.width && media.height
      ? `${String(media.width)} × ${String(media.height)}, `
      : "";
  return `${KIND_LABELS[media.kind]}, ${pixels}${formatBytes(media.size)}`;
}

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
      {/* Only the files scroll; the page links stay at the bottom, as under a table. */}
      <ul
        aria-label="Files"
        className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-3 overflow-y-auto p-3 sm:grid-cols-3 sm:gap-4 sm:p-4 xl:grid-cols-5"
      >
        {data.data.map((media) => (
          <li key={media.id} className="min-w-0">
            <Link
              href={`${PATH}/${media.id}` as Route}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border-strong bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <MediaThumb media={media} />
              <span className="flex min-w-0 flex-col gap-0.5 p-3">
                <span className="truncate text-sm font-medium group-hover:text-primary-strong">
                  {media.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {summary(media)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Pagination
        pathname={PATH}
        searchParams={searchParams}
        meta={data.meta}
      />
    </Card>
  );
}
