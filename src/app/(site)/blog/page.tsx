import { Suspense } from "react";
import { LanguageSwitch } from "@/components/blog/language-switch";
import { PostCard } from "@/components/blog/post-card";
import { Container } from "@/components/layout/container";
import { PageHero } from "@/components/layout/page-hero";
import {
  CategoryFilter,
  CategoryFilterNav,
} from "@/components/ui/category-filter";
import { pageMetadata } from "@/lib/metadata";
import { countPosts, translatedSlugs } from "@/lib/post-list";
import { POST_LANGUAGE } from "@/lib/post-language";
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
  const translated = translatedSlugs(posts);
  const filterBase = {
    listId: LIST_ID,
    basePath: "/blog",
    param: "category",
    navLabel: "Filter posts by category",
    allLabel: "All",
    noun: { singular: "post", plural: "posts" },
    counts: countPosts(posts),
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
            <div className="flex flex-wrap items-center justify-between gap-4">
              {categories.length > 0 ? (
                <Suspense
                  fallback={<CategoryFilterNav {...filterBase} active="all" />}
                >
                  <CategoryFilter {...filterBase} />
                </Suspense>
              ) : null}
              {translated.size > 0 ? <LanguageSwitch /> : null}
            </div>
            <ul
              id={LIST_ID}
              data-filter="all"
              className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3"
            >
              {posts.map((post) => (
                <li
                  key={post.id}
                  // One copy of a translated post shows (globals.css).
                  data-translated={
                    translated.has(post.slug)
                      ? POST_LANGUAGE[post.language].tag
                      : undefined
                  }
                  data-categories={post.categories.map((c) => c.slug).join(" ")}
                >
                  <PostCard
                    post={post}
                    translated={translated.has(post.slug)}
                    className="h-full"
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Container>
    </>
  );
}
