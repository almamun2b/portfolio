/** The fonts an author can give a piece of text, shared by the editor and the server's sanitizer. */
export interface TextFont {
  name: string;
  /** What is stored: the font, then what a visitor without it sees. */
  stack: string;
}

/** The site's own fonts. They come with the page, so every visitor has them. */
export const SITE_FONTS: TextFont[] = [
  { name: "Inter", stack: "var(--font-inter), sans-serif" },
  { name: "Space Grotesk", stack: "var(--font-space-grotesk), sans-serif" },
  { name: "JetBrains Mono", stack: "var(--font-jetbrains-mono), monospace" },
];

const NAME = "[\\p{L}\\p{N}][\\p{L}\\p{N} ._+-]{0,59}";
const NAMED = new RegExp(`^${NAME}$`, "u");
const LIKE = {
  serif: "serif",
  mono: "var(--font-jetbrains-mono), monospace",
  sans: "var(--font-inter), sans-serif",
} as const;
const escape = (text: string) => text.replace(/[()]/g, "\\$&");
const STACK = new RegExp(
  `^'(${NAME})', (?:${Object.values(LIKE).map(escape).join("|")})$`,
  "u",
);

const MONO = /mono|code|console|consolas|courier|terminal|typewriter|menlo/i;
const SERIF =
  /(?<!sans[- ]?)serif|times|georgia|garamond|palatino|baskerville|cambria|bodoni|didot|book|roman|song|ming|mincho|p052|c059|century schoolbook/i;

/** A font installed on the author's device; null for a name that isn't safe to write into a style. */
export function deviceFont(name: string): TextFont | null {
  if (!NAMED.test(name)) return null;
  const like = MONO.test(name) ? "mono" : SERIF.test(name) ? "serif" : "sans";
  return { name, stack: `'${name}', ${LIKE[like]}` };
}

/** The font in a stored `font-family`; null unless it is exactly what this file writes. */
export function fontOf(value: unknown): TextFont | null {
  if (typeof value !== "string") return null;
  const site = SITE_FONTS.find((font) => font.stack === value);
  if (site) return site;
  const name = STACK.exec(value)?.[1];
  return name ? { name, stack: value } : null;
}

/** For the sanitizer: the only `font-family` values it lets through. */
export const FONT_STACKS = [
  STACK,
  ...SITE_FONTS.map(({ stack }) => new RegExp(`^${escape(stack)}$`)),
];
