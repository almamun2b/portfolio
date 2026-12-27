import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { ClearFilters } from "@/components/ui/clear-filters";
import { FilterSelect } from "@/components/ui/filter-select";
import { ListBody, ListRegion } from "@/components/ui/list-region";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { KIND_LABELS, MEDIA_KINDS } from "@/lib/media/rules";
import { mediaListParamsSchema } from "@/lib/schemas/media";
import { first, firstOf, withParams } from "@/lib/url-state";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import {
  getMediaTotals,
  listMedia,
} from "@/server/modules/media/media.service";
import { uploadProblem } from "@/server/modules/media/media.storage";
import { MediaGrid } from "./_components/media-grid";
import { MediaSort } from "./_components/media-sort";
import { StorageHelp } from "./_components/storage-help";
import { UploadDialog } from "./_components/upload-dialog";
import { librarySummary } from "./_components/library-summary";

export const metadata: Metadata = { title: "Media" };

/** The filters share a row of their own until the search field fits beside them. */
const FILTER = "min-w-0 sm:w-auto xl:w-44";

export default async function MediaPage({
  searchParams,
}: PageProps<"/admin/media">) {
  await requireAccess("media");
  const query = await searchParams;
  const params = mediaListParamsSchema.parse(
    firstOf(query, [
      "page",
      "limit",
      "searchTerm",
      "kind",
      "visibility",
      "usage",
      "sortBy",
      "sortOrder",
    ]),
  );
  const [data, totals, problem] = await Promise.all([
    listMedia(params),
    getMediaTotals(params.usage),
    uploadProblem(),
  ]);
  if (data.meta.total > 0 && params.page > data.meta.totalPage) {
    redirect(
      withParams("/admin/media", query, {
        page: data.meta.totalPage,
      }) as Route,
    );
  }

  return (
    <ListRegion>
      <PageHeader
        title="Media"
        description={librarySummary(totals, params.usage)}
        actions={problem === null ? <UploadDialog /> : undefined}
      />
      {problem === null ? null : <StorageHelp problem={problem} />}
      <div className="flex flex-wrap gap-3 sm:items-center 2xl:flex-nowrap">
        <SearchInput
          action="/admin/media"
          label="Search media"
          placeholder="Search by name, file name or description"
          defaultValue={params.searchTerm}
          preserve={{
            kind: params.kind,
            visibility: params.visibility,
            usage: params.usage,
            sortBy: first(query.sortBy),
            sortOrder: first(query.sortOrder),
            limit: first(query.limit),
          }}
        />
        <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 xl:flex xl:w-auto">
          <FilterSelect
            param="kind"
            label="Filter by type"
            value={params.kind}
            allLabel="All types"
            className={FILTER}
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
            className={FILTER}
            options={[
              { value: "PUBLIC", label: "Public" },
              { value: "PRIVATE", label: "Private" },
            ]}
          />
          <FilterSelect
            param="usage"
            label="Filter by use"
            value={params.usage}
            allLabel="All files"
            className={FILTER}
            options={[
              { value: "USED", label: "In use" },
              { value: "UNUSED", label: "Not used" },
            ]}
          />
          <MediaSort sortBy={params.sortBy} sortOrder={params.sortOrder} />
        </div>
        <ClearFilters />
      </div>
      <ListBody>
        <MediaGrid data={data} params={params} searchParams={query} />
      </ListBody>
    </ListRegion>
  );
}
