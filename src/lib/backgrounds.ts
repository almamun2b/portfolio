// The animated backgrounds an admin can choose from (Settings › Background).
// Each id has a scene in src/components/effects/background/scenes.ts.

export const BACKGROUNDS = [
  "constellation",
  "murmuration",
  "loom",
  "orrery",
  "glass-web",
  "code-web",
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
  murmuration: {
    label: "Murmuration",
    description:
      "A flock of folded darts that turns as one and parts around the pointer.",
  },
  loom: {
    label: "Light loom",
    description:
      "Twisting bands of fine threads, with light running along them.",
  },
  orrery: {
    label: "Orrery",
    description:
      "A slow instrument of engraved rings, with small bodies on their orbits.",
  },
  "glass-web": {
    label: "Glass web",
    description:
      "Drifting points in a web, with knots, ribbons and drops of clear glass.",
  },
  "code-web": {
    label: "Code web",
    description:
      "The same web with a developer's things in it: braces, servers, a database, cubes. Sparks run along the threads like data.",
  },
  "solar-system": {
    label: "Solar system",
    description:
      "The sun and its planets in front of the Milky Way. A planet you point at comes near, with its moons.",
  },
};

export function isBackground(value: unknown): value is Background {
  return BACKGROUNDS.some((id) => id === value);
}
