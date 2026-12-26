import type { Metadata } from "next";
import { OG_SIZE } from "./og";
import { feedHref, feedTitle } from "./feed";
import { POST_LANGUAGES } from "./post-language";
import { site } from "./site";

// Next merges metadata per top-level key, so a page's `openGraph` replaces the
// root layout's and drops the image that src/app/opengraph-image.tsx attached.
// Pages therefore carry the default card explicitly. Routes with their own
// opengraph-image file (case studies) still win: file metadata takes priority.
const defaultImage = {
  url: "/opengraph-image",
  ...OG_SIZE,
  alt: `${site.name}, Full-Stack Software Engineer`,
};

const FEED_LINKS = POST_LANGUAGES.map((language) => ({
  url: feedHref(language),
  title: feedTitle(language),
}));

/**
 * Per-page metadata with a canonical URL and matching Open Graph / Twitter
 * fields (AGENTS.md › SEO checklist). The root layout's title template adds
 * the site name, so pass the page's own title only. `languages` is hreflang: the
 * address of each translation, this page's own included.
 */
export function pageMetadata({
  title,
  description,
  path,
  type = "website",
  locale = site.locale,
  languages,
  image,
  article,
  feeds = false,
}: {
  title?: string;
  description: string;
  path: string;
  type?: "website" | "profile";
  locale?: string;
  languages?: Record<string, string> | undefined;
  /** Picture for shared links, instead of the site's own card. */
  image?: { url: string; alt: string } | undefined;
  /** ISO dates of an article, and what it is filed under. */
  article?: {
    publishedAt: string;
    updatedAt: string;
    section?: string | undefined;
  };
  /** Lists the blog's RSS feeds, so that readers find them from here. */
  feeds?: boolean;
}): Metadata {
  const images = [image ?? defaultImage];
  return {
    ...(title ? { title } : {}),
    description,
    alternates: {
      canonical: path,
      ...(languages ? { languages } : {}),
      ...(feeds ? { types: { "application/rss+xml": FEED_LINKS } } : {}),
    },
    openGraph: {
      url: path,
      title: title ? `${title} · ${site.name}` : site.title,
      description,
      siteName: site.name,
      locale,
      images,
      ...(article
        ? {
            type: "article" as const,
            publishedTime: article.publishedAt,
            modifiedTime: article.updatedAt,
            authors: [`${site.url}/about`],
            ...(article.section ? { section: article.section } : {}),
          }
        : { type }),
    },
    twitter: {
      card: "summary_large_image",
      title: title ? `${title} · ${site.name}` : site.title,
      description,
      site: site.twitter,
      creator: site.twitter,
      images,
    },
  };
}
