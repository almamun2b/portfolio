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
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  TetrahedronGeometry,
  TorusGeometry,
} from "three";
import { wrap } from "./particles";

/** What rises out of the page comes back after this much, so it is long. */
export const HEIGHT = 110;
/** The scene's time when a page opens (START in stage.ts). */
const OPENING = 14;

type Ink = "a" | "b" | "c";

interface Kind {
  solid: () => BufferGeometry;
  at: readonly [x: number, y: number, z: number];
  ink: Ink;
  opacity: number;
  /** Its edges only: the diagonals of its flat sides would hide its form. */
  edges?: true;
  /** A ring faces the page and rocks a little: from its edge it is a bar. */
  ring?: true;
}

// The page opens on the picture of the first Constellation: its six solids in
// their sizes and inks, spread over the page, and its two rings in their places.
const FIRST: readonly Kind[] = [
  {
    solid: () => new OctahedronGeometry(4),
    at: [-17, -7, -4],
    ink: "a",
    opacity: 0.13,
  },
  {
    solid: () => new TetrahedronGeometry(3),
    at: [17, 8, -3],
    ink: "b",
    opacity: 0.09,
  },
  {
    solid: () => new IcosahedronGeometry(2.5),
    at: [1, 13, -9],
    ink: "c",
    opacity: 0.08,
  },
  {
    solid: () => new OctahedronGeometry(2.5),
    at: [4, -11, -6],
    ink: "a",
    opacity: 0.13,
  },
  {
    solid: () => new TetrahedronGeometry(2),
    at: [-24, 2, -10],
    ink: "b",
    opacity: 0.09,
  },
  {
    solid: () => new OctahedronGeometry(1.8),
    at: [26, 2, -8],
    ink: "c",
    opacity: 0.08,
  },
  {
    solid: () => new TorusGeometry(8, 0.3, 16, 80),
    at: [25, -10, -15],
    ink: "a",
    opacity: 0.05,
    ring: true,
  },
  {
    solid: () => new TorusGeometry(5, 0.2, 12, 60),
    at: [-30, 15, -20],
    ink: "b",
    opacity: 0.04,
    ring: true,
  },
];

// These wait below, left and right in turn, and come up as the page is read.
const BELOW: readonly Kind[] = [
  {
    solid: () => new BoxGeometry(4.4, 4.4, 4.4),
    at: [16, -31, -4],
    ink: "b",
    opacity: 0.17,
    edges: true,
  },
  {
    solid: () => new TorusGeometry(6.5, 0.25, 14, 72),
    at: [-23, -42, -14],
    ink: "a",
    opacity: 0.05,
    ring: true,
  },
  {
    solid: () => new CylinderGeometry(3, 3, 2.2, 6),
    at: [18, -52, -5],
    ink: "a",
    opacity: 0.18,
    edges: true,
  },
  {
    solid: () => new CylinderGeometry(3, 3, 2, 3),
    at: [-17, -64, -4],
    ink: "c",
    opacity: 0.17,
    edges: true,
  },
  {
    solid: () => new TorusGeometry(5, 0.2, 12, 60),
    at: [22, -73, -16],
    ink: "b",
    opacity: 0.05,
    ring: true,
  },
];

function draw(
  { solid, edges, opacity, ink }: Kind,
  colors: Record<Ink, Color>,
) {
  const look = { color: colors[ink], transparent: true, opacity };
  const geometry = solid();
  if (!edges)
    return new Mesh(
      geometry,
      new MeshBasicMaterial({ ...look, wireframe: true }),
    );
  const lines = new EdgesGeometry(geometry);
  geometry.dispose();
  return new LineSegments(lines, new LineBasicMaterial(look));
}

/**
 * Slow wireframe solids and rings, which rise with the points. `spread` brings
 * them together on a narrow page.
 */
export function createShapes(colors: Record<Ink, Color>, spread: number) {
  const group = new Group();
  const shapes = [...FIRST, ...BELOW].map((kind, i) => {
    const mesh = draw(kind, colors);
    const [x, home, z] = kind.at;
    mesh.position.set(x * spread, home, z);
    group.add(mesh);
    return { ...kind, mesh, home, phase: i * 2.4 };
  });
  return {
    group,
    recolor(next: Record<Ink, Color>) {
      for (const { mesh, ink } of shapes) mesh.material.color.copy(next[ink]);
    },
    place(rise: number, time: number) {
      shapes.forEach(({ mesh, home, phase, ring }, i) => {
        const way = i % 2 ? -1 : 1;
        if (ring) {
          mesh.position.y = wrap(home + rise, HEIGHT);
          mesh.rotation.x = 0.42 * way * Math.sin((time - OPENING) * 0.09);
          mesh.rotation.y = 0.4 * Math.sin((time - OPENING) * 0.06);
        } else {
          const float = Math.sin(time * 0.3 + phase);
          mesh.position.y = wrap(home + float + rise, HEIGHT);
          mesh.rotation.x = phase + time * 0.07 * way;
          mesh.rotation.y = phase * 0.7 + time * 0.09;
        }
      });
    },
  };
}
