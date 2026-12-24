import { describe, expect, it } from "vitest";
import { pageWindow } from "@/lib/page-window";
import {
  featuredGroup,
  groupPosts,
  paginatePosts,
  relatedPosts,
} from "@/lib/post-list";
import { withHeadingIds } from "@/lib/rich-text/headings";

const post = (
  slug: string,
  language: "EN" | "BN",
  categories: string[] = [],
  featured = false,
) => ({
  slug,
  language,
  featured,
  categories: categories.map((category) => ({ slug: category })),
});

describe("a post and its translation", () => {
  const groups = groupPosts([
    post("a", "EN", ["backend"]),
    post("b", "BN"),
    post("a", "BN", ["network"]),
  ]);

  it("are one group, in the order they came, with every category", () => {
    expect(groups.map((group) => group.slug)).toEqual(["a", "b"]);
    expect(groups[0]?.copies.map((copy) => copy.language)).toEqual([
      "EN",
      "BN",
    ]);
    expect(groups[0]?.categories).toEqual(["backend", "network"]);
  });

  it("are featured together, else the newest post is", () => {
    expect(featuredGroup(groups)?.slug).toBe("a");
    const chosen = groupPosts([post("a", "EN"), post("b", "BN", [], true)]);
    expect(featuredGroup(chosen)?.slug).toBe("b");
    expect(featuredGroup([])).toBeUndefined();
  });
});

describe("pages of the list", () => {
  const groups = groupPosts([
    post("a", "EN", ["backend"]),
    post("b", "EN", ["backend"]),
    post("c", "EN"),
    post("d", "EN", ["backend"]),
  ]);

  it("are counted per category", () => {
    const { tokens, pages } = paginatePosts(groups, undefined, 2);
    expect(tokens.get("b")).toBe("all-1 backend-1");
    expect(tokens.get("d")).toBe("all-2 backend-2");
    expect(pages).toEqual({ all: 2, backend: 2 });
  });

  it("leave the featured post out of the full list only", () => {
    const { tokens, pages } = paginatePosts(groups, "a", 3);
    expect(tokens.get("a")).toBe("backend-1");
    expect(tokens.get("d")).toBe("all-1 backend-1");
    expect(pages).toEqual({ all: 1, backend: 1 });
  });
});

describe("posts to read next", () => {
  const posts = [
    post("new", "EN", ["frontend"]),
    post("near", "EN", ["backend"]),
    post("near", "BN", ["backend"]),
    post("me", "BN", ["backend"]),
    post("me", "EN", ["backend"]),
    post("old", "EN"),
  ];

  it("share the category first, in the reader's language when there is one", () => {
    const next = relatedPosts(posts, post("me", "BN", ["backend"]));
    expect(next.map((p) => `${p.slug} ${p.language}`)).toEqual([
      "near BN",
      "new EN",
      "old EN",
    ]);
  });

  it("stop at the number asked for", () => {
    expect(relatedPosts(posts, post("me", "EN"), 1)).toHaveLength(1);
  });
});

describe("page numbers", () => {
  it("keep both ends and the neighbours, with gaps between", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(6, 20)).toEqual([1, null, 5, 6, 7, null, 20]);
    expect(pageWindow(20, 20)).toEqual([1, null, 19, 20]);
  });
});

describe("the table of contents", () => {
  it("lists the h2 headings and gives each an id, Bengali too", () => {
    const { html, headings } = withHeadingIds(
      "<h2>One &amp; <strong>two</strong></h2><h3>No</h3><h2>মেইল পাঠানো</h2>",
    );
    expect(headings).toEqual([
      { id: "one-two", text: "One & two" },
      { id: "মেইল-পাঠানো", text: "মেইল পাঠানো" },
    ]);
    expect(html).toContain('<h2 id="one-two">One &amp;');
    expect(html).toContain('<h2 id="মেইল-পাঠানো">');
    expect(html).toContain("<h3>No</h3>");
  });

  it("never repeats an id, not even one the page itself uses", () => {
    const { headings } = withHeadingIds(
      "<h2>Main</h2><h2>Same</h2><h2>Same</h2><h2>!?</h2><h2> </h2>",
    );
    expect(headings.map(({ id }) => id)).toEqual([
      "main-2",
      "same",
      "same-2",
      "section",
    ]);
  });
});
