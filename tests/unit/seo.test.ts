import { describe, expect, it } from "vitest";
import { rssFeed } from "@/lib/feed";
import { blogPostingJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/metadata";

const post = {
  slug: "a-post",
  language: "EN" as const,
  title: "Tags & <angles>",
  excerpt: "What it says.\u0007",
  categories: [{ id: "c", name: "Q&A", slug: "qa" }],
  coverUrl: null,
  publishedAt: "2026-01-02T03:04:05.000Z",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-02-03T00:00:00.000Z",
};

describe("rssFeed", () => {
  it("lists one language, escaped, with the dates of the posts", () => {
    const bengali = { ...post, language: "BN" as const, title: "বাংলা" };
    const feed = rssFeed("EN", [post, bengali]);
    expect(feed).toContain("<title>Tags &amp; &lt;angles&gt;</title>");
    expect(feed).toContain("<category>Q&amp;A</category>");
    expect(feed).toContain("<pubDate>Fri, 02 Jan 2026 03:04:05 GMT</pubDate>");
    expect(feed).toContain("/blog/a-post</link>");
    expect(feed).not.toContain("\u0007");
    expect(feed).not.toContain("বাংলা");
    expect(rssFeed("BN", [post, bengali])).toContain("/bn/blog/a-post</link>");
  });
});

describe("what search engines and shared links get of a post", () => {
  it("has a picture without a cover, and its dates", () => {
    const data = blogPostingJsonLd(post);
    expect(data.image).toMatch(/^http.*\/opengraph-image$/);
    expect(data.datePublished).toBe(post.publishedAt);
    expect(data.dateModified).toBe(post.updatedAt);
    expect(
      pageMetadata({
        title: post.title,
        description: post.excerpt,
        path: "/blog/a-post",
        article: post,
      }).openGraph,
    ).toMatchObject({
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
    });
  });
});
