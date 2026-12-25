/** The line heights an author can give a paragraph; without one the block keeps its own. */
export const LINE_HEIGHTS = [
  "1",
  "1.15",
  "1.3",
  "1.5",
  "1.75",
  "2",
  "2.5",
] as const;

export const lineHeightOf = (value: unknown): string | null =>
  LINE_HEIGHTS.find((height) => height === value) ?? null;

/** For the sanitizer. */
export const LINE_HEIGHT_VALUES = [
  new RegExp(
    `^(?:${LINE_HEIGHTS.map((h) => h.replace(".", "\\.")).join("|")})$`,
  ),
];

/** How many steps a paragraph can be moved in. */
export const MAX_INDENT = 6;

/** 1 to 6; null is not moved in. */
export function indentOf(value: unknown): number | null {
  const steps = Number(value);
  return Number.isInteger(steps) && steps >= 1 && steps <= MAX_INDENT
    ? steps
    : null;
}

export const INDENT_VALUES = Array.from({ length: MAX_INDENT }, (_, i) =>
  String(i + 1),
);

export type TextDir = "ltr" | "rtl";

export const dirOf = (value: unknown): TextDir | null =>
  value === "ltr" || value === "rtl" ? value : null;
