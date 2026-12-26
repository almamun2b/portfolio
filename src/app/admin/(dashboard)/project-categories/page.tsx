import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { ListBody, ListRegion } from "@/components/ui/list-region";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { projectCategoryListParamsSchema } from "@/lib/schemas/project-categories";
import { first, firstOf, withParams } from "@/lib/url-state";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listProjectCategories } from "@/server/modules/project-categories/project-categories.service";
import { AddProjectCategoryButton } from "./_components/add-project-category-button";
import { ProjectCategoriesTable } from "./_components/project-categories-table";

export const metadata: Metadata = { title: "Project categories" };

export default async function ProjectCategoriesPage({
  searchParams,
}: PageProps<"/admin/project-categories">) {
  await requireAccess("projectCategories");
  const query = await searchParams;
  const params = projectCategoryListParamsSchema.parse(
    firstOf(query, ["page", "limit", "searchTerm", "sortBy", "sortOrder"]),
  );
  const data = await listProjectCategories(params);
  if (data.meta.total > 0 && params.page > data.meta.totalPage) {
    redirect(
      withParams("/admin/project-categories", query, {
        page: data.meta.totalPage,
      }) as Route,
    );
  }

  return (
    <ListRegion>
      <PageHeader
        title="Project categories"
        description="Categories for projects only. They drive the /projects filter and the badges on case studies."
        actions={<AddProjectCategoryButton />}
      />
      <SearchInput
        action="/admin/project-categories"
        label="Search project categories"
        placeholder="Search by name or slug"
        defaultValue={params.searchTerm}
        preserve={{
          sortBy: first(query.sortBy),
          sortOrder: first(query.sortOrder),
          limit: first(query.limit),
        }}
      />
      <ListBody>
        <ProjectCategoriesTable
          data={data}
          params={params}
          searchParams={query}
        />
      </ListBody>
    </ListRegion>
  );
}
