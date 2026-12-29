// The animated backgrounds an admin can choose from (Settings › Background).
// Each id has a scene in src/components/effects/background/scenes.ts.

export const BACKGROUNDS = [
  "constellation",
  "constellation-2",
  "murmuration",
  "loom",
  "orrery",
  "glass-web",
  "code-web",
  "dot-cube",
  "solar-system",
] as const;
export type Background = (typeof BACKGROUNDS)[number];

/** What the site shows until an admin chooses. */
export const DEFAULT_BACKGROUND: Background = "constellation";

export const BACKGROUND_INFO: Record<
  Background,
  { label: string; description: string }
> = {
  constellation: {
    label: "Constellation",
    description: "Drifting points joined by faint lines, and slow wireframes.",
  },
  "constellation-2": {
    label: "Constellation 2",
    description:
      "The same points, lines and wireframes, which rise as you scroll while new ones come up from below.",
  },
  murmuration: {
    label: "Murmuration",
    description:
      "A flock of folded darts that turns as one under rising stars, over folded mountains and still water.",
  },
  loom: {
    label: "Light loom",
    description:
      "Twisting bands of fine threads, with light running along them.",
  },
  orrery: {
    label: "Orrery",
    description:
      "A slow instrument of engraved rings, beside a chart of the northern sky with its real constellations.",
  },
  "glass-web": {
    label: "Glass web",
    description:
      "A web that goes on into the distance, with cubes, hexagons, pyramids and rings of clear glass.",
  },
  "code-web": {
    label: "Code web",
    description:
      "The same deep web with small signs of code in it: tags, braces, brackets, and a few wireframe shapes.",
  },
  "dot-cube": {
    label: "Dot cube",
    description:
      "A hollow cube of dots that turns, and turns inside out, among small ones that rise with the page. The dots at the pointer grow.",
  },
  "solar-system": {
    label: "Solar system",
    description:
      "The sun and its planets in front of the Milky Way. Scrolling turns it slowly and calmly.",
  },
};

export function isBackground(value: unknown): value is Background {
  return BACKGROUNDS.some((id) => id === value);
}
