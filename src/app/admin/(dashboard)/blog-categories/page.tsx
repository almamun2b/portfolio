import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { ListBody, ListRegion } from "@/components/ui/list-region";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { blogCategoryListParamsSchema } from "@/lib/schemas/blog-categories";
import { first, firstOf, withParams } from "@/lib/url-state";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listBlogCategories } from "@/server/modules/blog-categories/blog-categories.service";
import { AddBlogCategoryButton } from "./_components/add-blog-category-button";
import { BlogCategoriesTable } from "./_components/blog-categories-table";

export const metadata: Metadata = { title: "Blog categories" };

export default async function BlogCategoriesPage({
  searchParams,
}: PageProps<"/admin/blog-categories">) {
  await requireAccess("blogCategories");
  const query = await searchParams;
  const params = blogCategoryListParamsSchema.parse(
    firstOf(query, ["page", "limit", "searchTerm", "sortBy", "sortOrder"]),
  );
  const data = await listBlogCategories(params);
  if (data.meta.total > 0 && params.page > data.meta.totalPage) {
    redirect(
      withParams("/admin/blog-categories", query, {
        page: data.meta.totalPage,
      }) as Route,
    );
  }

  return (
    <ListRegion>
      <PageHeader
        title="Blog categories"
        description="Categories for blog posts only. They drive the /blog filter and the badges on posts."
        actions={<AddBlogCategoryButton />}
      />
      <SearchInput
        action="/admin/blog-categories"
        label="Search blog categories"
        placeholder="Search by name or slug"
        defaultValue={params.searchTerm}
        preserve={{
          sortBy: first(query.sortBy),
          sortOrder: first(query.sortOrder),
          limit: first(query.limit),
        }}
      />
      <ListBody>
        <BlogCategoriesTable data={data} params={params} searchParams={query} />
      </ListBody>
    </ListRegion>
  );
}
