import type { Metadata } from "next";
import { PostPage, postMetadata } from "@/components/blog/post-page";
import { slugParams } from "@/lib/static-params";
import { getPostSlugs } from "@/server/modules/content/posts.service";

export async function generateStaticParams() {
  return slugParams(await getPostSlugs("EN"));
}

export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return postMetadata({ slug, language: "EN" });
}

// See projects/[slug]/page.tsx: no <Suspense> around the article.
export const ensureStatic = "navigation";
export const instant = false;

export default async function EnglishPostPage({
  params,
}: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  return <PostPage slug={slug} language="EN" />;
}
