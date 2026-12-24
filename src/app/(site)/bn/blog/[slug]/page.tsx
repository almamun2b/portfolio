import type { Metadata } from "next";
import { PostPage, postMetadata } from "@/components/blog/post-page";
import { slugParams } from "@/lib/static-params";
import { getPostSlugs } from "@/server/modules/content/posts.service";

export async function generateStaticParams() {
  return slugParams(await getPostSlugs("BN"));
}

export async function generateMetadata({
  params,
}: PageProps<"/bn/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return postMetadata({ slug, language: "BN" });
}

// See projects/[slug]/page.tsx: no <Suspense> around the article.
export const ensureStatic = "navigation";
export const instant = false;

export default async function BengaliPostPage({
  params,
}: PageProps<"/bn/blog/[slug]">) {
  const { slug } = await params;
  return <PostPage slug={slug} language="BN" />;
}
