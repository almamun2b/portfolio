import { brand } from "@/lib/brand-colors";

export type Rgb = readonly [number, number, number];

/** The theme's `--scene-*` colours, as numbers from 0 to 1. */
export interface Palette {
  point: Rgb;
  a: Rgb;
  b: Rgb;
  c: Rgb;
  /** Light is added on a dark page and laid over a light one. */
  dark: boolean;
}

/** The tokens are always written as #rrggbb (styles/color-systems). */
export function toRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => {
    const value = css.getPropertyValue(name).trim();
    return toRgb(/^#[\da-f]{6}$/i.test(value) ? value : fallback);
  };
  return {
    point: read("--scene-point", brand.scene.point),
    a: read("--scene-a", brand.scene.a),
    b: read("--scene-b", brand.scene.b),
    c: read("--scene-c", brand.scene.c),
    dark: !document.documentElement.classList.contains("light"),
  };
}
