/** The bullets and numbers a list can have; `value` is the CSS `list-style-type`. */
export const BULLET_STYLES = [
  { value: "disc", label: "Filled circle", sample: "●" },
  { value: "circle", label: "Open circle", sample: "○" },
  { value: "square", label: "Square", sample: "■" },
] as const;

export const NUMBER_STYLES = [
  { value: "decimal", label: "Numbers", sample: "1, 2, 3" },
  { value: "lower-alpha", label: "Small letters", sample: "a, b, c" },
  { value: "upper-alpha", label: "Capital letters", sample: "A, B, C" },
  { value: "lower-roman", label: "Small Roman numerals", sample: "i, ii, iii" },
  {
    value: "upper-roman",
    label: "Capital Roman numerals",
    sample: "I, II, III",
  },
  { value: "lower-greek", label: "Greek letters", sample: "α, β, γ" },
  { value: "bengali", label: "Bengali numbers", sample: "১, ২, ৩" },
] as const;

const STYLES = {
  bulletList: BULLET_STYLES.map(({ value }) => value as string),
  orderedList: NUMBER_STYLES.map(({ value }) => value as string),
};
export type ListKind = keyof typeof STYLES;

/** What the old HTML attribute `<ol type="a">` calls them. */
const HTML_TYPES: Record<string, string> = {
  "1": "decimal",
  a: "lower-alpha",
  A: "upper-alpha",
  i: "lower-roman",
  I: "upper-roman",
};

/** The style of a list as stored; null for the plain one and for anything unknown. */
export function listStyleOf(kind: ListKind, value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = HTML_TYPES[value] ?? value.replace("-latin", "-alpha");
  return STYLES[kind].includes(name) ? name : null;
}

const values = (kind: ListKind) => [
  new RegExp(`^(?:${STYLES[kind].join("|")})$`),
];

/** For the sanitizer. */
export const LIST_STYLE_VALUES = {
  bulletList: values("bulletList"),
  orderedList: values("orderedList"),
};
