import { pack, toStep } from "./web";

// What hangs in the two webs, built from corners: simple solids (a cube, a
// hexagonal prism, a pyramid, an octahedron), and the signs programmers write.
// Each is a set of edges, and the solids have faces for the light to fall on.

type Point = readonly [x: number, y: number, z: number];
type Flat = readonly [x: number, y: number];

/** What the shaders get, four numbers for each copy or corner. */
export interface Things {
  /** Two ends of an edge: (x and y), (z and thing), (x and y), (z and sign). */
  edges: number[];
  /** Corners of triangles: (x and y), (z and thing), (two of its slope), which side. */
  faces: number[];
}

/** A thing is never larger than this from its middle. */
export const SIZE = 1.6;
const step = (value: number) => toStep(value, -SIZE, SIZE);

/** Collects the edges and faces of one thing. */
function createPen(things: Things, thing: number) {
  const edge = (a: Point, b: Point, sign = 0) => {
    things.edges.push(
      pack(step(a[0]), step(a[1])),
      pack(step(a[2]), thing),
      pack(step(b[0]), step(b[1])),
      pack(step(b[2]), sign),
    );
  };
  /** A flat face around its corners, in order. */
  const face = (...corners: readonly Point[]) => {
    const [a, b, c] = corners;
    if (!a || !b || !c) return;
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const slope = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const long = Math.hypot(...slope) || 1;
    const [nx = 0, ny = 0, nz = 0] = slope.map((n) => n / long);
    for (let i = 2; i < corners.length; i++)
      for (const [x, y, z] of [a, corners[i - 1] ?? a, corners[i] ?? a])
        things.faces.push(
          pack(step(x), step(y)),
          pack(step(z), thing),
          pack(toStep(nx, -1, 1), toStep(ny, -1, 1)),
          nz < 0 ? -1 : 1,
        );
  };
  /** A solid: its corners, and which of them each face has, in order. */
  const solid = (corners: readonly Point[], sides: readonly number[][]) => {
    const drawn = new Set<string>();
    for (const side of sides) {
      const around = side.flatMap((i) => {
        const corner = corners[i];
        return corner ? [corner] : [];
      });
      face(...around);
      side.forEach((from, i) => {
        const to = side[(i + 1) % side.length] ?? from;
        const [a, b] = [corners[from], corners[to]];
        // Two faces share an edge; it is drawn once.
        const name = [from, to].sort((x, y) => x - y).join();
        if (!a || !b || drawn.has(name)) return;
        drawn.add(name);
        edge(a, b);
      });
    }
  };
  /** One stroke of a sign: a thin line, without a body. */
  const stroke = (path: readonly Flat[]) => {
    path.slice(1).forEach(([x, y], i) => {
      const [px, py] = path[i] ?? [x, y];
      edge([px, py, 0], [x, y, 0], 1);
    });
  };
  return { solid, stroke };
}
type Pen = ReturnType<typeof createPen>;

const cube = ({ solid }: Pen) => {
  const half = 0.72;
  solid(
    Array.from({ length: 8 }, (_, i): Point => [
      i & 1 ? half : -half,
      i & 2 ? half : -half,
      i & 4 ? half : -half,
    ]),
    [
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 3, 7, 5],
    ],
  );
};

const hexagon = ({ solid }: Pen) => {
  const six = [0, 1, 2, 3, 4, 5];
  const ring = (z: number) =>
    six.map((i): Point => {
      const angle = (i / 6) * Math.PI * 2;
      return [Math.cos(angle), Math.sin(angle), z];
    });
  solid(
    [...ring(-0.34), ...ring(0.34)],
    [
      six,
      six.map((i) => i + 6),
      ...six.map((i) => [i, (i + 1) % 6, ((i + 1) % 6) + 6, i + 6]),
    ],
  );
};

const pyramid = ({ solid }: Pen) => {
  const far = 0.68;
  solid(
    [
      [far, far, far],
      [far, -far, -far],
      [-far, far, -far],
      [-far, -far, far],
    ],
    [
      [0, 1, 2],
      [0, 1, 3],
      [0, 2, 3],
      [1, 2, 3],
    ],
  );
};

const octahedron = ({ solid }: Pen) => {
  solid(
    [
      [1.1, 0, 0],
      [0, 0, 1.1],
      [-1.1, 0, 0],
      [0, 0, -1.1],
      [0, 1.1, 0],
      [0, -1.1, 0],
    ],
    [0, 1, 2, 3].flatMap((i) => [
      [i, (i + 1) % 4, 4],
      [i, (i + 1) % 4, 5],
    ]),
  );
};

const mirrored = (path: readonly Flat[]) => path.map(([x, y]): Flat => [-x, y]);

/** `</>` */
const tag = ({ stroke }: Pen) => {
  const angle: Flat[] = [
    [0.62, 0.58],
    [1.2, 0],
    [0.62, -0.58],
  ];
  stroke(angle);
  stroke(mirrored(angle));
  stroke([
    [-0.22, -0.78],
    [0.22, 0.78],
  ]);
};

/** The upper half of `}`: an arm that bends into the point in the middle. */
const ARM: readonly Flat[] = [
  [0.4, 0.92],
  [0.56, 0.89],
  [0.66, 0.79],
  [0.69, 0.62],
  [0.69, 0.32],
  [0.74, 0.13],
  [0.9, 0],
];

/** `{ }` */
const braces = ({ stroke }: Pen) => {
  const lower = ARM.map(([x, y]): Flat => [x, -y]).reverse();
  const brace = [...ARM, ...lower.slice(1)];
  stroke(brace);
  stroke(mirrored(brace));
};

/** `( )` */
const parens = ({ stroke }: Pen) => {
  const arc = Array.from({ length: 13 }, (_, i): Flat => {
    const angle = (i / 12 - 0.5) * 1.9;
    return [Math.cos(angle) * 1.1 - 0.35, Math.sin(angle) * 1.1];
  });
  stroke(arc);
  stroke(mirrored(arc));
};

/** `#` */
const hash = ({ stroke }: Pen) => {
  for (const at of [-0.3, 0.3]) {
    stroke([
      [at - 0.14, -0.78],
      [at + 0.14, 0.78],
    ]);
    stroke([
      [-0.76, at],
      [0.76, at],
    ]);
  }
};

const MAKERS = {
  cube,
  hexagon,
  pyramid,
  octahedron,
  tag,
  braces,
  parens,
  hash,
};
export type ThingName = keyof typeof MAKERS;

/** Everything of a scene; the number of a thing is its place in the list. */
export function buildThings(names: readonly ThingName[]): Things {
  const things: Things = { edges: [], faces: [] };
  names.forEach((name, i) => {
    MAKERS[name](createPen(things, i));
  });
  return things;
}
