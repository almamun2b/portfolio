import { hsvToRgb, parseColor } from "./convert";

type Rgba = [number, number, number, number];

function parse(color: string): Rgba {
  const parsed = parseColor(color);
  if (!parsed) throw new Error(`Unparseable colour: ${color}`);
  const { r, g, b } = hsvToRgb(parsed);
  return [r, g, b, parsed.a];
}

function luminance([r, g, b]: Rgba) {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast of `fg` (a see-through one is laid over `bg`) against `bg`: 1 to 21. */
export function contrast(fg: string, bg: string): number {
  const back = parse(bg);
  const front = parse(fg);
  const alpha = front[3];
  const mixed: Rgba = [
    front[0] * alpha + back[0] * (1 - alpha),
    front[1] * alpha + back[1] * (1 - alpha),
    front[2] * alpha + back[2] * (1 - alpha),
    1,
  ];
  const [hi, lo] = [luminance(mixed), luminance(back)].sort((a, b) => b - a);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** What normal text needs to be readable (WCAG AA). */
export const READABLE = 4.5;

/** Black or white, whichever reads better on `bg`. */
export const textOn = (bg: string): "#000000" | "#ffffff" =>
  contrast("#000000", bg) >= contrast("#ffffff", bg) ? "#000000" : "#ffffff";
