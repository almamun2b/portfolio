import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import type { PostDTO } from "@/lib/dto";
import { pageMetadata } from "@/lib/metadata";
import {
  POST_LANGUAGE,
  postAlternates,
  postHref,
  type PostLanguage,
} from "@/lib/post-language";
import { relatedPosts } from "@/lib/post-list";
import {
  getPostBySlug,
  getPostImageSizes,
  getPostLanguages,
  getPosts,
} from "@/server/modules/content/posts.service";
import { getMovedSlug } from "@/server/modules/content/slug-redirects";
import { PostArticle } from "./post-article";

// What /blog/[slug] and /bn/blog/[slug] share. The language comes from the
// route, never from the visitor's location: each address always shows the same
// text, to people and to search engines.

interface Address {
  slug: string;
  language: PostLanguage;
}

/**
 * The published post, or a real 404 for a slug nobody published. An address
 * whose language isn't published leads to the one that is, for now (307): the
 * translation may come later.
 */
async function requirePost({
  slug,
  language,
}: Address): Promise<{ post: PostDTO; languages: PostLanguage[] }> {
  const [post, languages] = await Promise.all([
    getPostBySlug(slug, language),
    getPostLanguages(slug),
  ]);
  if (post) return { post, languages };
  const [other] = languages;
  if (other) redirect(postHref({ slug, language: other }));
  // The slug was changed after the post was published.
  const moved = await getMovedSlug("POST", slug);
  if (moved) {
    const [first, ...rest] = await getPostLanguages(moved);
    if (first)
      permanentRedirect(
        postHref({
          slug: moved,
          language: rest.includes(language) ? language : first,
        }),
      );
  }
  notFound();
}

/** Decides the 404 or the redirect before the page body streams. */
export async function postMetadata(address: Address): Promise<Metadata> {
  const { post, languages } = await requirePost(address);
  return pageMetadata({
    title: post.seoTitle ?? post.title,
    description: post.seoDescription ?? post.excerpt,
    path: postHref(post),
    article: {
      publishedAt: post.publishedAt ?? post.createdAt,
      updatedAt: post.updatedAt,
      section: post.categories[0]?.name,
    },
    feeds: true,
    locale: POST_LANGUAGE[post.language].ogLocale,
    languages: postAlternates(post.slug, languages),
    image: post.coverUrl
      ? { url: post.coverUrl, alt: post.coverAlt ?? post.title }
      : undefined,
  });
}

export async function PostPage(address: Address) {
  const [{ post, languages }, posts] = await Promise.all([
    requirePost(address),
    getPosts(),
  ]);
  const imageSizes = await getPostImageSizes(post.body);
  return (
    <PostArticle
      imageSizes={imageSizes}
      post={post}
      languages={languages}
      related={relatedPosts(posts, post)}
    />
  );
}
