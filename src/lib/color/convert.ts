/**
 * Colour conversions for the colour picker. Everything goes through HSV,
 * which is what the picker's area (saturation × value) and hue slider show.
 */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}
/** h in 0–360, the rest in 0–1. */
export interface Hsva {
  h: number;
  s: number;
  v: number;
  a: number;
}

export type ColorFormat = "hex" | "rgb" | "hsl";

const byte = (n: number) => Math.round(Math.min(255, Math.max(0, n)));
const hex2 = (n: number) => byte(n).toString(16).padStart(2, "0");
const unit = (n: number) => Math.min(1, Math.max(0, n));

export function hsvToRgb({ h, s, v }: Omit<Hsva, "a">): Rgb {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return byte(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return { r: channel(5), g: channel(3), b: channel(1) };
}

export function rgbToHsv({ r, g, b }: Rgb): Omit<Hsva, "a"> {
  const max = Math.max(r, g, b);
  const span = max - Math.min(r, g, b);
  const sector =
    span === 0
      ? 0
      : max === r
        ? ((g - b) / span + 6) % 6
        : max === g
          ? (b - r) / span + 2
          : (r - g) / span + 4;
  return { h: sector * 60, s: max === 0 ? 0 : span / max, v: max / 255 };
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const v = l + s * Math.min(l, 1 - l);
  return hsvToRgb({ h: h % 360, s: v === 0 ? 0 : 2 * (1 - l / v), v });
}

function rgbToHsl(rgb: Rgb) {
  const { h, s, v } = rgbToHsv(rgb);
  const l = v * (1 - s / 2);
  const span = Math.min(l, 1 - l);
  return { h, s: span === 0 ? 0 : (v - l) / span, l };
}

/** `#rrggbb`, or `#rrggbbaa` when the colour is see-through. */
export function toHex(color: Hsva): string {
  const { r, g, b } = hsvToRgb(color);
  const alpha = color.a < 1 ? hex2(color.a * 255) : "";
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${alpha}`;
}

export function formatColor(color: Hsva, format: ColorFormat): string {
  if (format === "hex") return toHex(color);
  const alpha = color.a < 1 ? ` / ${String(Math.round(color.a * 100))}%` : "";
  const rgb = hsvToRgb(color);
  if (format === "rgb")
    return `rgb(${String(rgb.r)} ${String(rgb.g)} ${String(rgb.b)}${alpha})`;
  const { h, s, l } = rgbToHsl(rgb);
  const percent = (n: number) => `${String(Math.round(n * 100))}%`;
  return `hsl(${String(Math.round(h) % 360)} ${percent(s)} ${percent(l)}${alpha})`;
}

const HEX = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const FUNCTION =
  /^(rgb|hsl)a?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)(%?)[\s,]+([\d.]+)%?(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i;

/** Reads hex, `rgb()` and `hsl()` in old and new syntax; null when it isn't a colour. */
export function parseColor(input: string): Hsva | null {
  const text = input.trim();
  const hex = HEX.exec(text)?.[1];
  if (hex) {
    const full = hex.length <= 4 ? hex.replace(/./g, "$&$&") : hex;
    const at = (i: number) => Number.parseInt(full.slice(i, i + 2), 16);
    return {
      ...rgbToHsv({ r: at(0), g: at(2), b: at(4) }),
      a: full.length === 8 ? at(6) / 255 : 1,
    };
  }
  const match = FUNCTION.exec(text);
  if (!match) return null;
  const [, kind = "", x = "", y = "", percent, z = "", alpha, alphaPercent] =
    match;
  const a =
    alpha === undefined ? 1 : unit(Number(alpha) / (alphaPercent ? 100 : 1));
  const [p, q, w] = [Number(x), Number(y), Number(z)];
  if ([p, q, w, a].some(Number.isNaN)) return null;
  if (kind.toLowerCase() === "hsl")
    return { ...rgbToHsv(hslToRgb(p, unit(q / 100), unit(w / 100))), a };
  if (percent || [p, q, w].some((n) => n > 255)) return null;
  return { ...rgbToHsv({ r: p, g: q, b: w }), a };
}
