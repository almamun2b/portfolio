import { Suspense } from "react";
import { PostCard } from "@/components/blog/post-card";
import { Container } from "@/components/layout/container";
import { PageHero } from "@/components/layout/page-hero";
import {
  CategoryFilter,
  CategoryFilterNav,
} from "@/components/ui/category-filter";
import { pageMetadata } from "@/lib/metadata";
import { getBlogCategories } from "@/server/modules/content/categories.service";
import { getPosts } from "@/server/modules/content/posts.service";

const LIST_ID = "blog-list";

export const metadata = pageMetadata({
  title: "Blog",
  description:
    "Notes on full-stack engineering, Next.js, PostgreSQL, and Shopify apps by Md Abdul Mamun.",
  path: "/blog",
});

export default async function BlogPage() {
  const [posts, categories] = await Promise.all([
    getPosts(),
    getBlogCategories(),
  ]);
  const counts: Record<string, number> = { all: posts.length };
  for (const post of posts) {
    for (const category of post.categories) {
      counts[category.slug] = (counts[category.slug] ?? 0) + 1;
    }
  }
  const filterBase = {
    listId: LIST_ID,
    basePath: "/blog",
    param: "category",
    navLabel: "Filter posts by category",
    allLabel: "All",
    noun: { singular: "post", plural: "posts" },
    counts,
    categories,
  };
  return (
    <>
      <PageHero
        path="blog"
        title="Notes from"
        highlight="the build"
        description="What I learn shipping production web apps: the decisions, the trade-offs, and the bugs."
      />
      <Container className="pb-12">
        {posts.length === 0 ? (
          <p className="rounded-3xl border border-border glass p-8 text-muted-foreground">
            No posts yet. Check back soon.
          </p>
        ) : (
          <div className="flex flex-col gap-8">
            {categories.length > 0 ? (
              <Suspense
                fallback={<CategoryFilterNav {...filterBase} active="all" />}
              >
                <CategoryFilter {...filterBase} />
              </Suspense>
            ) : null}
            <ul
              id={LIST_ID}
              data-filter="all"
              className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3"
            >
              {posts.map((post) => (
                <li
                  key={post.slug}
                  data-categories={post.categories.map((c) => c.slug).join(" ")}
                >
                  <PostCard post={post} className="h-full" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Container>
    </>
  );
}
