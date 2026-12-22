import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { FilterSelect } from "@/components/ui/filter-select";
import { ListBody, ListRegion } from "@/components/ui/list-region";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { formatBytes } from "@/lib/files";
import { KIND_LABELS, MEDIA_KINDS } from "@/lib/media/rules";
import { mediaListParamsSchema } from "@/lib/schemas/media";
import { first, firstOf, withParams } from "@/lib/url-state";
import { getStorage } from "@/server/core/storage";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import {
  getMediaTotals,
  listMedia,
} from "@/server/modules/media/media.service";
import { MediaGrid } from "./_components/media-grid";
import { MediaSort } from "./_components/media-sort";
import { StorageHelp } from "./_components/storage-help";
import { UploadDialog } from "./_components/upload-dialog";

export const metadata: Metadata = { title: "Media" };

export default async function MediaPage({
  searchParams,
}: PageProps<"/admin/media">) {
  await requireAdmin();
  const query = await searchParams;
  const params = mediaListParamsSchema.parse(
    firstOf(query, [
      "page",
      "limit",
      "searchTerm",
      "kind",
      "visibility",
      "sortBy",
      "sortOrder",
    ]),
  );
  const [data, totals] = await Promise.all([
    listMedia(params),
    getMediaTotals(),
  ]);
  if (data.meta.total > 0 && params.page > data.meta.totalPage) {
    redirect(
      withParams("/admin/media", query, {
        page: data.meta.totalPage,
      }) as Route,
    );
  }
  const ready = getStorage() !== null;

  return (
    <ListRegion>
      <PageHeader
        title="Media"
        description={
          totals.count === 0
            ? "Images, videos, audio and documents for posts and projects."
            : `${String(totals.count)} ${totals.count === 1 ? "file" : "files"}, ${formatBytes(totals.size)} used.`
        }
        actions={
          ready ? (
            <UploadDialog privateReady={getStorage("PRIVATE") !== null} />
          ) : undefined
        }
      />
      {ready ? null : <StorageHelp />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          action="/admin/media"
          label="Search media"
          placeholder="Search by name or description"
          defaultValue={params.searchTerm}
          preserve={{
            kind: params.kind,
            visibility: params.visibility,
            sortBy: first(query.sortBy),
            sortOrder: first(query.sortOrder),
            limit: first(query.limit),
          }}
        />
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <FilterSelect
            param="kind"
            label="Filter by type"
            value={params.kind}
            allLabel="All types"
            options={MEDIA_KINDS.map((kind) => ({
              value: kind,
              label: `${KIND_LABELS[kind]}s`.replace("Audios", "Audio"),
            }))}
          />
          <FilterSelect
            param="visibility"
            label="Filter by who can open it"
            value={params.visibility}
            allLabel="Public and private"
            options={[
              { value: "PUBLIC", label: "Public" },
              { value: "PRIVATE", label: "Private" },
            ]}
          />
          <MediaSort sortBy={params.sortBy} sortOrder={params.sortOrder} />
        </div>
      </div>
      <ListBody>
        <MediaGrid data={data} params={params} searchParams={query} />
      </ListBody>
    </ListRegion>
  );
}
