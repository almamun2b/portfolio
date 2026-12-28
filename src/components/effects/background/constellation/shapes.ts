// © Md Abdul Mamun

import type { BufferGeometry, Color } from "three";
import {
  BoxGeometry,
  CylinderGeometry,
  EdgesGeometry,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  OctahedronGeometry,
  TetrahedronGeometry,
  TorusGeometry,
  WireframeGeometry,
} from "three";
import { wrap } from "./particles";

/** Taller than what is seen by the largest shape, which so comes in whole. */
const HEIGHT = 84;

type Ink = "a" | "b" | "c";

interface Kind {
  solid: () => BufferGeometry;
  at: readonly [x: number, y: number, z: number];
  ink: Ink;
  opacity: number;
  /** A ring rocks a little: seen from its edge it would be a bar. */
  ring?: true;
}

// Placed by hand: large and small, left and right take turns on the way down,
// and a screen never has more than three or four of them.
const KINDS: readonly Kind[] = [
  {
    solid: () => new OctahedronGeometry(4),
    at: [23, 9, -5],
    ink: "a",
    opacity: 0.14,
  },
  {
    solid: () => new TorusGeometry(5, 0.2, 12, 60),
    at: [-26, 11, -20],
    ink: "b",
    opacity: 0.045,
    ring: true,
  },
  {
    solid: () => new TetrahedronGeometry(3),
    at: [-17, -8, -2],
    ink: "b",
    opacity: 0.12,
  },
  {
    solid: () => new TorusGeometry(8, 0.3, 16, 80),
    at: [21, -17, -15],
    ink: "a",
    opacity: 0.05,
    ring: true,
  },
  {
    solid: () => new IcosahedronGeometry(2.6),
    at: [-21, -27, -6],
    ink: "c",
    opacity: 0.09,
  },
  {
    solid: () => new BoxGeometry(3.6, 3.6, 3.6),
    at: [15, -37, -2],
    ink: "a",
    opacity: 0.13,
  },
  {
    solid: () => new CylinderGeometry(2.4, 2.4, 1.6, 6),
    at: [19, 27, -3],
    ink: "b",
    opacity: 0.13,
  },
  {
    solid: () => new OctahedronGeometry(1.8),
    at: [-15, 30, -1],
    ink: "c",
    opacity: 0.11,
  },
];

function toLines({ solid, ring }: Kind): BufferGeometry {
  const whole = solid();
  const lines = ring ? new WireframeGeometry(whole) : new EdgesGeometry(whole);
  whole.dispose();
  return lines;
}

/**
 * Slow solids drawn by their edges, and two rings, which rise with the points.
 * `spread` brings them together on a narrow page.
 */
export function createShapes(colors: Record<Ink, Color>, spread: number) {
  const group = new Group();
  const shapes = KINDS.map((kind, i) => {
    const material = new LineBasicMaterial({
      color: colors[kind.ink],
      transparent: true,
      opacity: kind.opacity,
    });
    const lines = new LineSegments(toLines(kind), material);
    const [x, home, z] = kind.at;
    lines.position.set(x * spread, home, z);
    group.add(lines);
    return { ...kind, lines, material, home, phase: i * 2.4 };
  });
  return {
    group,
    recolor(next: Record<Ink, Color>) {
      for (const { material, ink } of shapes) material.color.copy(next[ink]);
    },
    place(rise: number, time: number) {
      shapes.forEach(({ lines, home, phase, ring }, i) => {
        const float = Math.sin(time * 0.3 + phase) * 0.6;
        lines.position.y = wrap(home + float + rise, HEIGHT);
        if (ring) {
          lines.rotation.x = 0.7 * Math.sin(time * 0.11 + phase);
          lines.rotation.y = 0.6 * Math.cos(time * 0.09 + phase);
        } else {
          const way = i % 2 ? -1 : 1;
          lines.rotation.x = phase + time * 0.07 * way;
          lines.rotation.y = phase * 0.7 + time * 0.09;
        }
      });
    },
  };
}
