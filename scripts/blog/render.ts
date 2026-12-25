import { Marked, type Token, type Tokens } from "marked";

/** How a picture named in the post is written into the page; null when it doesn't exist. */
export type PictureSource = (file: string) => string | null;

// The names people write after ``` and the ones the editor's code block knows
// (CODE_LANGUAGES in src/lib/rich-text/highlight.ts).
const CODE_NAMES: Record<string, string> = {
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  ts: "typescript",
  tsx: "typescript",
  sh: "bash",
  shell: "bash",
  html: "xml",
  yml: "yaml",
  py: "python",
  gql: "graphql",
};

const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const isImage = (token: Token | undefined): token is Tokens.Image =>
  token?.type === "image";

/** The picture of a paragraph that holds nothing else. */
function loneImage(token: Token): Tokens.Image | null {
  if (token.type !== "paragraph") return null;
  const [first, ...rest] = token.tokens ?? [];
  return isImage(first) && rest.length === 0 ? first : null;
}

function withoutCheckbox(tokens: Token[]): Token[] {
  return tokens
    .filter((token) => token.type !== "checkbox")
    .map((token) =>
      "tokens" in token && token.tokens
        ? { ...token, tokens: withoutCheckbox(token.tokens) }
        : token,
    );
}

/**
 * The live page shows the cover and the title by itself, so the ones a post
 * opens with (they make the file read well on its own) are left out.
 */
function withoutOpening(tokens: Token[], cover: string): Token[] {
  const rest = tokens.filter((token) => token.type !== "space");
  if (rest[0] && loneImage(rest[0])?.href === cover) rest.shift();
  if (rest[0]?.type === "heading" && (rest[0] as Tokens.Heading).depth === 1)
    rest.shift();
  return rest;
}

/**
 * Markdown to the HTML the blog editor reads back without loss: its checklist
 * markup, its code language names, a line break where the file has one, and
 * pictures as blocks of their own.
 */
export function renderPost(
  markdown: string,
  { cover, picture }: { cover: string; picture: PictureSource },
): { html: string; missing: string[] } {
  const missing: string[] = [];
  const image = ({ href, text }: Tokens.Image) => {
    const src = href.startsWith("https://") ? href : picture(href);
    // The editor calls the file what it is called here (`paste.ts`).
    const name = href.split("/").at(-1) ?? "";
    if (src)
      return `<img src="${escape(src)}" alt="${escape(text)}" data-name="${escape(name)}">`;
    missing.push(href);
    return "";
  };
  const marked = new Marked({
    gfm: true,
    breaks: true,
    renderer: {
      image,
      code: ({ text, lang }) => {
        const name = (lang ?? "").trim().toLowerCase();
        const known = CODE_NAMES[name] ?? name;
        const attribute = known ? ` class="language-${escape(known)}"` : "";
        return `<pre><code${attribute}>${escape(text)}</code></pre>\n`;
      },
      // Links to other sites open in a new window, as they always have.
      link({ href, title, tokens }) {
        const about = title ? ` title="${escape(title)}"` : "";
        const target = /^https?:/i.test(href) ? ' target="_blank"' : "";
        return `<a href="${escape(href)}"${about}${target}>${this.parser.parseInline(tokens)}</a>`;
      },
      paragraph(token) {
        const alone = loneImage(token);
        if (!alone) return `<p>${this.parser.parseInline(token.tokens)}</p>\n`;
        const caption = alone.title
          ? `<figcaption>${escape(alone.title)}</figcaption>`
          : "";
        return caption
          ? `<figure>${image(alone)}${caption}</figure>\n`
          : `${image(alone)}\n`;
      },
      list(token) {
        if (!token.items.length || !token.items.every((item) => item.task))
          return false;
        const items = token.items.map((item) => {
          const inline = withoutCheckbox(item.tokens).flatMap((part) =>
            "tokens" in part && part.tokens ? part.tokens : [part],
          );
          return `<li data-type="taskItem" data-checked="${String(Boolean(item.checked))}"><p>${this.parser.parseInline(inline).trim()}</p></li>`;
        });
        return `<ul data-type="taskList">${items.join("")}</ul>\n`;
      },
    },
  });
  const tokens = withoutOpening(marked.lexer(markdown), cover);
  return { html: marked.parser(tokens).trim(), missing };
}
