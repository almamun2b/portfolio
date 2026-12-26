import type { PostSummaryDTO } from "./dto";
import { POST_LANGUAGE, postHref, type PostLanguage } from "./post-language";
import { absoluteUrl, site } from "./site";

/** Address of a language's feed, beside its posts. */
export const feedHref = (language: PostLanguage) =>
  language === "BN" ? "/bn/feed.xml" : "/feed.xml";

export const feedTitle = (language: PostLanguage) =>
  language === "BN" ? `${site.name}: ব্লগ` : `${site.name}: blog`;

const xml = (text: string) =>
  text
    // XML 1.0 can't hold these at all, not even escaped.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const date = (iso: string) => new Date(iso).toUTCString();

type FeedPost = Pick<
  PostSummaryDTO,
  | "slug"
  | "language"
  | "title"
  | "excerpt"
  | "categories"
  | "publishedAt"
  | "createdAt"
  | "updatedAt"
>;

/** RSS 2.0 of the posts in one language, newest first. */
export function rssFeed(language: PostLanguage, all: FeedPost[]): string {
  const posts = all.filter((post) => post.language === language);
  const updated = posts
    .map((post) => post.updatedAt)
    .sort()
    .at(-1);
  const items = posts.map((post) => {
    const url = xml(absoluteUrl(postHref(post)));
    return `    <item>
      <title>${xml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${xml(post.excerpt)}</description>
      <pubDate>${date(post.publishedAt ?? post.createdAt)}</pubDate>
${post.categories.map(({ name }) => `      <category>${xml(name)}</category>\n`).join("")}    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(feedTitle(language))}</title>
    <link>${xml(absoluteUrl("/blog"))}</link>
    <description>Notes on full-stack engineering by ${xml(site.name)}.</description>
    <language>${POST_LANGUAGE[language].tag}</language>
    <atom:link href="${xml(absoluteUrl(feedHref(language)))}" rel="self" type="application/rss+xml"/>
${updated ? `    <lastBuildDate>${date(updated)}</lastBuildDate>\n` : ""}${items.join("\n")}
  </channel>
</rss>
`;
}
