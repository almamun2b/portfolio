export interface PostHeading {
  id: string;
  text: string;
}

/** Ids the page around the post already uses. */
const TAKEN = ["main", "page-title", "more-posts"];

const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
  "&amp;": "&",
};

const plainText = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(
      /&(?:lt|gt|quot|#39|nbsp|amp);/g,
      (entity) => ENTITIES[entity] ?? "",
    )
    .replace(/\s+/g, " ")
    .trim();

/** Letters of any language, with the marks Bengali vowels are written as. */
const slugOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\u200c\u200d]+/gu, "-")
    .replace(/^-+|-+$/g, "");

/**
 * Gives every h2 of a sanitized post an id to link to, and lists them for the
 * table of contents. It runs when the post is shown, so older posts have it
 * too and nothing extra is stored. Only for sanitized HTML: its headings have
 * no id yet, and "<h2" is always a real tag.
 */
export function withHeadingIds(html: string): {
  html: string;
  headings: PostHeading[];
} {
  const headings: PostHeading[] = [];
  const used = new Set(TAKEN);
  const out = html.replace(
    /<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/g,
    (whole: string, attributes: string | undefined, inner: string) => {
      const text = plainText(inner);
      if (!text) return whole;
      const base = slugOf(text) || "section";
      let id = base;
      for (let n = 2; used.has(id); n += 1) id = `${base}-${String(n)}`;
      used.add(id);
      headings.push({ id, text });
      return `<h2 id="${id}"${attributes ?? ""}>${inner}</h2>`;
    },
  );
  return { html: out, headings };
}
