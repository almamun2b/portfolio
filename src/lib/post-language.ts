import type { Route } from "next";

// The languages a blog post is written in. A post and its translation share a
// slug, and each language has its own address: search engines ask for one URL
// per language, linked with hreflang, and no redirect by location.

export const POST_LANGUAGES = ["EN", "BN"] as const;
export type PostLanguage = (typeof POST_LANGUAGES)[number];

/** The order in the admin, where a post is written in Bengali first. */
export const EDITOR_LANGUAGES = ["BN", "EN"] as const;
export const otherLanguage = (language: PostLanguage): PostLanguage =>
  language === "BN" ? "EN" : "BN";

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
    /** For the admin, which is in English. */
    name: "English",
    readHere: "Read in English",
    table: "Table",
    featured: "Featured",
    newest: "Newest",
    readArticle: "Read the article",
    contents: "On this page",
    share: "Share",
    shareOn: (place: string) => `Share on ${place}`,
    copyLink: "Copy link",
    copied: "Link copied",
    copyFailed: "The link couldn't be copied",
    more: "More from the blog",
    allPosts: "All posts",
    contactTitle: "Have something to build?",
    contactText: "Tell me about the role or the project.",
    contact: "Contact me",
    date: longDate("en-GB"),
    minutes: (n: number) => `${String(n)} min read`,
  },
  BN: {
    tag: "bn",
    ogLocale: "bn_BD",
    label: "বাংলা",
    name: "Bengali",
    readHere: "বাংলায় পড়ুন",
    table: "টেবিল",
    featured: "বাছাই করা",
    newest: "সবচেয়ে নতুন",
    readArticle: "পুরোটা পড়ুন",
    contents: "এই পেজে যা আছে",
    share: "শেয়ার করুন",
    shareOn: (place: string) => `${place}-এ শেয়ার করুন`,
    copyLink: "লিংক কপি করুন",
    copied: "লিংক কপি হয়েছে",
    copyFailed: "লিংক কপি করা যায়নি",
    more: "ব্লগের আরও লেখা",
    allPosts: "সব লেখা",
    contactTitle: "কিছু বানাতে চান?",
    contactText: "কাজ বা প্রজেক্টের কথা আমাকে জানান।",
    contact: "যোগাযোগ করুন",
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
