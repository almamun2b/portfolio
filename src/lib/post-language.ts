import type { Route } from "next";

// The languages a blog post is written in. A post and its translation share a
// slug, and each language has its own address: search engines ask for one URL
// per language, linked with hreflang, and no redirect by location.

export const POST_LANGUAGES = ["EN", "BN"] as const;
export type PostLanguage = (typeof POST_LANGUAGES)[number];

/** Where a post lives. The Bengali copy has a prefix, like any translated page. */
export const postHref = ({
  slug,
  language,
}: {
  slug: string;
  language: PostLanguage;
}) => `${language === "BN" ? "/bn" : ""}/blog/${slug}` as Route;

const longDate = (locale: string) => {
  const format = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  });
  return (iso: string) => format.format(new Date(iso));
};
const bengaliNumber = new Intl.NumberFormat("bn-BD");

/** Everything a page says around a post, in the post's own language. */
export const POST_LANGUAGE = {
  EN: {
    /** BCP 47 tag, for `lang` and hreflang. */
    tag: "en",
    ogLocale: "en_US",
    label: "English",
    back: "← blog",
    readHere: "Read in English",
    table: "Table",
    date: longDate("en-GB"),
    minutes: (n: number) => `${String(n)} min read`,
  },
  BN: {
    tag: "bn",
    ogLocale: "bn_BD",
    label: "বাংলা",
    back: "← ব্লগ",
    readHere: "বাংলায় পড়ুন",
    table: "টেবিল",
    date: longDate("bn-BD"),
    minutes: (n: number) => `${bengaliNumber.format(n)} মিনিটের পড়া`,
  },
} as const satisfies Record<PostLanguage, object>;

/**
 * hreflang addresses of a post, or none when it exists in one language only.
 * Each copy lists every copy, itself included; `x-default` is what a reader of
 * any other language gets.
 */
export function postAlternates(
  slug: string,
  languages: readonly PostLanguage[],
): Record<string, string> | undefined {
  if (languages.length < 2) return undefined;
  return {
    ...Object.fromEntries(
      languages.map((language) => [
        POST_LANGUAGE[language].tag,
        postHref({ slug, language }),
      ]),
    ),
    "x-default": postHref({ slug, language: "EN" }),
  };
}
