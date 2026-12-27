import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { ClearFilters } from "@/components/ui/clear-filters";
import { FilterSelect } from "@/components/ui/filter-select";
import { ListBody, ListRegion } from "@/components/ui/list-region";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { ButtonLink } from "@/components/ui/button-link";
import { projectListParamsSchema } from "@/lib/schemas/projects";
import { first, firstOf, withParams } from "@/lib/url-state";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listProjects } from "@/server/modules/projects/projects.service";
import { listAllProjectCategories } from "@/server/modules/project-categories/project-categories.service";
import { Plus } from "lucide-react";
import { ProjectsTable } from "./_components/projects-table";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({
  searchParams,
}: PageProps<"/admin/projects">) {
  await requireAccess("projects");
  const query = await searchParams;
  const params = projectListParamsSchema.parse(
    firstOf(query, [
      "page",
      "limit",
      "searchTerm",
      "status",
      "categoryId",
      "sortBy",
      "sortOrder",
    ]),
  );
  const [data, categories] = await Promise.all([
    listProjects(params),
    listAllProjectCategories(),
  ]);
  if (data.meta.total > 0 && params.page > data.meta.totalPage) {
    redirect(
      withParams("/admin/projects", query, {
        page: data.meta.totalPage,
      }) as Route,
    );
  }

  return (
    <ListRegion>
      <PageHeader
        title="Projects"
        description="Case studies shown on the landing page and /projects. Drafts stay private until you publish them."
        actions={
          <ButtonLink href="/admin/projects/new">
            <Plus aria-hidden="true" /> Add project
          </ButtonLink>
        }
      />
      <div className="flex flex-wrap gap-3 sm:items-center lg:flex-nowrap">
        <SearchInput
          action="/admin/projects"
          label="Search projects"
          placeholder="Search by title or summary"
          defaultValue={params.searchTerm}
          preserve={{
            status: params.status,
            categoryId: params.categoryId,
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
            { value: "PUBLISHED", label: "Published" },
            { value: "DRAFT", label: "Draft" },
          ]}
        />
        <FilterSelect
          param="categoryId"
          label="Filter by project category"
          value={params.categoryId}
          allLabel="All project categories"
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
        />
        <ClearFilters />
      </div>
      <ListBody>
        <ProjectsTable data={data} params={params} searchParams={query} />
      </ListBody>
    </ListRegion>
  );
}
