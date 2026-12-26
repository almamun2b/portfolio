import { contrast } from "@/lib/color/contrast";

// The colours an author can give to text and to what is behind it. The named
// ones are tokens in globals.css with a value for each theme, so they are
// always readable. Any other colour is stored as plain #rrggbb.

export const COLOR_NAMES = [
  "gray",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

/** `ink` colours the text, `mark` the space behind it. */
export type ColorUse = "ink" | "mark";

export const themeColor = (use: ColorUse, name: ColorName) =>
  `var(--${use}-${name})`;

/** Browsers write `#101010` as `rgb(16, 16, 16)` when they turn a page into HTML. */
const RGB = /^rgb\((\d{1,3}), ?(\d{1,3}), ?(\d{1,3})\)$/;
const values = (use: ColorUse) => [
  new RegExp(`^var\\(--${use}-(?:${COLOR_NAMES.join("|")})\\)$`),
  /^#[\da-f]{6}$/i,
  RGB,
];

/** For the sanitizer: the only colours it lets through. */
export const COLOR_VALUES = { ink: values("ink"), mark: values("mark") };

/** A stored colour, or null when it is not one this editor writes. */
export function colorOf(use: ColorUse, value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  const rgb = RGB.exec(text);
  if (rgb)
    return `#${rgb
      .slice(1)
      .map((part) => Math.min(255, Number(part)).toString(16).padStart(2, "0"))
      .join("")}`;
  return COLOR_VALUES[use].some((allowed) => allowed.test(text)) ? text : null;
}

export const isCustomColor = (value: string | null | undefined) =>
  value?.startsWith("#") ?? false;

export interface ThemeBackgrounds {
  dark: string;
  light: string;
}

/**
 * No single colour reaches the 4.5 of WCAG AA on both the dark and the light
 * page: the best one gets about 4.3. So this asks for 4, which can be met.
 */
const READABLE_IN_BOTH = 4;

/** The themes a custom text colour is hard to read in. */
export function hardToRead(
  color: string,
  backgrounds: ThemeBackgrounds,
): (keyof ThemeBackgrounds)[] {
  if (!isCustomColor(color)) return [];
  return (["dark", "light"] as const).filter(
    (theme) => contrast(color, backgrounds[theme]) < READABLE_IN_BOTH,
  );
}
