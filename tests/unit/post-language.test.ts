import { describe, expect, it } from "vitest";
import {
  BLOG_LANGUAGE_INIT_SCRIPT,
  BLOG_LANGUAGE_KEY,
} from "@/components/blog/blog-language-init";
import { blogPostingJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/metadata";
import { POST_LANGUAGE, postAlternates, postHref } from "@/lib/post-language";
import { countPosts } from "@/lib/post-list";
import { postBodySchema, postListParamsSchema } from "@/lib/schemas/posts";

describe("post addresses", () => {
  it("gives each language its own", () => {
    expect(postHref({ slug: "a", language: "EN" })).toBe("/blog/a");
    expect(postHref({ slug: "a", language: "BN" })).toBe("/bn/blog/a");
  });

  it("lists every copy for hreflang, with English for everyone else", () => {
    expect(postAlternates("a", ["EN", "BN"])).toEqual({
      en: "/blog/a",
      bn: "/bn/blog/a",
      "x-default": "/blog/a",
    });
    expect(postAlternates("a", ["BN"])).toBeUndefined();
  });
});

describe("text around a post", () => {
  it("is in the post's language", () => {
    const day = "2026-12-24T00:00:00.000Z";
    expect(POST_LANGUAGE.EN.date(day)).toBe("24 December 2026");
    expect(POST_LANGUAGE.BN.date(day)).toContain("ডিসেম্বর");
    expect(POST_LANGUAGE.EN.minutes(12)).toBe("12 min read");
    expect(POST_LANGUAGE.BN.minutes(12)).toBe("১২ মিনিটের পড়া");
  });
});

describe("language picked before the first paint", () => {
  const run = (timeZone: string, stored: string | null | Error) => {
    const dataset: Record<string, string> = {};
    const localStorage = {
      getItem: (key: string) => {
        if (stored instanceof Error) throw stored;
        return key === BLOG_LANGUAGE_KEY ? stored : null;
      },
    };
    const intl = {
      DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }),
    };
    // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call -- it ships as a string
    new Function("localStorage", "Intl", "document", BLOG_LANGUAGE_INIT_SCRIPT)(
      localStorage,
      intl,
      { documentElement: { dataset } },
    );
    return dataset.blogLang;
  };

  it("is Bengali in Bangladesh and English elsewhere", () => {
    expect(run("Asia/Dhaka", null)).toBe("bn");
    expect(run("Asia/Dacca", null)).toBe("bn");
    expect(run("America/New_York", null)).toBe("en");
    expect(run("Asia/Kolkata", null)).toBe("en");
  });

  it("puts the visitor's own choice first", () => {
    expect(run("Asia/Dhaka", "en")).toBe("en");
    expect(run("America/New_York", "bn")).toBe("bn");
    expect(run("Asia/Dhaka", "fr")).toBe("bn");
  });

  it("still picks one when storage is blocked", () => {
    expect(run("Asia/Dhaka", new Error("denied"))).toBe("bn");
  });
});

describe("the list", () => {
  const posts = [
    { slug: "a", categories: [{ slug: "backend" }] },
    { slug: "a", categories: [{ slug: "backend" }, { slug: "network" }] },
    { slug: "b", categories: [{ slug: "backend" }] },
  ];
  it("counts a post and its translation once", () => {
    expect(countPosts(posts)).toEqual({ all: 2, backend: 2, network: 1 });
    expect(countPosts([])).toEqual({ all: 0 });
  });
});

describe("post schema", () => {
  const body = {
    title: "A post",
    slug: "a-post",
    excerpt: "A summary that is long enough.",
    body: "<p>Hello</p>",
  };
  it("takes a known language and falls back to English", () => {
    expect(postBodySchema.parse(body).language).toBe("EN");
    expect(postBodySchema.parse({ ...body, language: "BN" }).language).toBe(
      "BN",
    );
    expect(postBodySchema.safeParse({ ...body, language: "FR" }).success).toBe(
      false,
    );
    expect(
      postListParamsSchema.parse({ language: "FR" }).language,
    ).toBeUndefined();
  });
});

describe("what search engines and link previews get", () => {
  it("names the language, the translations, and the cover", () => {
    const metadata = pageMetadata({
      title: "T",
      description: "D",
      path: "/bn/blog/a",
      article: {
        publishedAt: "2026-01-02T00:00:00.000Z",
        updatedAt: "2026-02-03T00:00:00.000Z",
      },
      locale: "bn_BD",
      languages: postAlternates("a", ["EN", "BN"]),
      image: { url: "/media/a.png", alt: "Cover" },
    });
    expect(metadata.alternates).toMatchObject({
      canonical: "/bn/blog/a",
      languages: { en: "/blog/a", bn: "/bn/blog/a" },
    });
    expect(metadata.openGraph).toMatchObject({
      locale: "bn_BD",
      images: [{ url: "/media/a.png", alt: "Cover" }],
    });
    expect(metadata.twitter?.images).toEqual([
      { url: "/media/a.png", alt: "Cover" },
    ]);
  });

  it("keeps the site's card and language for every other page", () => {
    const metadata = pageMetadata({ description: "D", path: "/about" });
    expect(metadata.alternates).toEqual({ canonical: "/about" });
    expect(metadata.openGraph).toMatchObject({
      locale: "en_US",
      images: [{ url: "/opengraph-image" }],
    });
  });

  it("puts the language in the structured data", () => {
    const data = blogPostingJsonLd({
      slug: "a",
      language: "BN",
      title: "T",
      excerpt: "E",
      coverUrl: null,
      publishedAt: null,
      updatedAt: "2026-12-24T00:00:00.000Z",
    });
    expect(data.inLanguage).toBe("bn");
    expect(data.url).toMatch(/\/bn\/blog\/a$/);
  });
});
