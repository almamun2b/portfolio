import { Suspense } from "react";
import { FeaturedPost } from "@/components/blog/featured-post";
import { LanguageSwitch } from "@/components/blog/language-switch";
import { PostCard } from "@/components/blog/post-card";
import { Container } from "@/components/layout/container";
import { PageHero } from "@/components/layout/page-hero";
import {
  CategoryFilter,
  CategoryFilterNav,
} from "@/components/ui/category-filter";
import { ListPager, ListPagerNav } from "@/components/ui/list-pager";
import type { PostSummaryDTO } from "@/lib/dto";
import { pageMetadata } from "@/lib/metadata";
import {
  countPosts,
  featuredGroup,
  groupPosts,
  paginatePosts,
  type PostGroup,
} from "@/lib/post-list";
import { POST_LANGUAGE } from "@/lib/post-language";
import { getBlogCategories } from "@/server/modules/content/categories.service";
import { getPosts } from "@/server/modules/content/posts.service";

const LIST_ID = "blog-list";

export const metadata = pageMetadata({
  title: "Blog",
  description:
    "Notes on full-stack engineering, Next.js, PostgreSQL, and Shopify apps by Md Abdul Mamun.",
  path: "/blog",
  feeds: true,
});

// Checked in dev: opening this page never waits (see (site)/layout.tsx).
export const instant = true;

export default async function BlogPage() {
  const [posts, categories] = await Promise.all([
    getPosts(),
    getBlogCategories(),
  ]);
  const groups = groupPosts(posts);
  const featured = featuredGroup(groups);
  const { tokens, pages } = paginatePosts(groups, featured?.slug);
  const listBase = {
    listId: LIST_ID,
    basePath: "/blog",
    param: "category",
    categories,
    pages,
  };
  const filterBase = {
    ...listBase,
    navLabel: "Filter posts by category",
    allLabel: "All",
    noun: { singular: "post", plural: "posts" },
    counts: countPosts(posts),
  };
  return (
    <>
      <PageHero
        path="blog"
        name="Blog"
        title="Notes from"
        highlight="the build"
        description="What I learn shipping production web apps: the decisions, the trade-offs, and the bugs."
      />
      <Container className="pb-12">
        {featured ? (
          <div className="flex flex-col gap-8">
            {featured.copies.map((post) => (
              <FeaturedPost
                key={post.id}
                post={post}
                translated={featured.copies.length > 1}
              />
            ))}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              {categories.length > 0 ? (
                <Suspense
                  fallback={<CategoryFilterNav {...filterBase} active="all" />}
                >
                  <CategoryFilter {...filterBase} />
                </Suspense>
              ) : null}
              {groups.some(({ copies }) => copies.length > 1) ? (
                <LanguageSwitch className="sm:ml-auto" />
              ) : null}
            </div>
            <PostList groups={groups} tokens={tokens} />
            <Suspense
              fallback={
                <ListPagerNav
                  {...listBase}
                  active="all"
                  page={1}
                  pageCount={pages.all ?? 1}
                />
              }
            >
              <ListPager {...listBase} />
            </Suspense>
          </div>
        ) : (
          <p className="rounded-3xl border border-border glass p-8 text-muted-foreground">
            No posts yet. Check back soon.
          </p>
        )}
      </Container>
    </>
  );
}

/** Every post in both languages; CSS and the filter pick the ones to show. */
function PostList({
  groups,
  tokens,
}: {
  groups: PostGroup<PostSummaryDTO>[];
  tokens: Map<string, string>;
}) {
  return (
    <ul
      id={LIST_ID}
      data-filter="all"
      data-paged=""
      tabIndex={-1}
      aria-label="Posts"
      className="grid scroll-mt-24 grid-cols-1 gap-5 outline-none md:grid-cols-2 xl:grid-cols-3"
    >
      {groups.flatMap(({ slug, copies }) =>
        copies.map((post) => (
          <li
            key={post.id}
            // One copy of a translated post shows (globals.css).
            data-translated={
              copies.length > 1 ? POST_LANGUAGE[post.language].tag : undefined
            }
            data-pages={tokens.get(slug)}
          >
            <PostCard
              post={post}
              translated={copies.length > 1}
              className="h-full"
            />
          </li>
        )),
      )}
    </ul>
  );
}
