import { pack, toStep } from "./web";

// The things of "Code web", built from corners: braces, tags, a database, a
// rack of servers, cubes, a terminal and a branch. Each is a set of edges, and
// of faces between them for the light to fall on.

export type Point = readonly [x: number, y: number, z: number];

/** What the shaders get, four numbers for each copy or corner. */
export interface Things {
  /** Two ends of an edge: (x and y), (z and thing), (x and y), (z and glow). */
  edges: number[];
  /** Corners of triangles: (x and y), (z and thing), (two of its slope), which side. */
  faces: number[];
}

/** A thing is never larger than this from its middle. */
export const SIZE = 1.6;
const step = (value: number) => toStep(value, -SIZE, SIZE);

/** Collects the edges and faces of one thing. */
function createPen(things: Things, thing: number) {
  const edge = (a: Point, b: Point, glow = 0) => {
    things.edges.push(
      pack(step(a[0]), step(a[1])),
      pack(step(a[2]), thing),
      pack(step(b[0]), step(b[1])),
      pack(step(b[2]), glow),
    );
  };
  /** A flat face with four corners, in order. */
  const face = (a: Point, b: Point, c: Point, d: Point) => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const slope = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const long = Math.hypot(...slope) || 1;
    const [nx = 0, ny = 0, nz = 0] = slope.map((n) => n / long);
    for (const [x, y, z] of [a, b, c, a, c, d])
      things.faces.push(
        pack(step(x), step(y)),
        pack(step(z), thing),
        pack(toStep(nx, -1, 1), toStep(ny, -1, 1)),
        nz < 0 ? -1 : 1,
      );
  };
  /** A path with a width, cut out of a plate: how the signs are made. */
  const sign = (path: readonly (readonly [number, number])[], deep = 0.16) => {
    const wide = 0.12;
    const sides = path.map(([x, y], i) => {
      const [px, py] = path[i - 1] ?? [x, y];
      const [nx, ny] = path[i + 1] ?? [x, y];
      const before = Math.atan2(y - py, x - px);
      const after = Math.atan2(ny - y, nx - x);
      const first = i === 0 ? after : before;
      const last = i === path.length - 1 ? before : after;
      // At a corner the two sides meet on the line between both directions.
      let bend = last - first;
      if (bend > Math.PI) bend -= Math.PI * 2;
      if (bend < -Math.PI) bend += Math.PI * 2;
      const across = first + bend / 2 + Math.PI / 2;
      const far = Math.min(wide / Math.cos(bend / 2), wide * 1.8);
      const [ox, oy] = [Math.cos(across) * far, Math.sin(across) * far];
      return { left: [x + ox, y + oy], right: [x - ox, y - oy] } as const;
    });
    const at = ([x, y]: readonly [number, number], z: number): Point => [
      x,
      y,
      z,
    ];
    sides.forEach((here, i) => {
      const next = sides[i + 1];
      const end = i === 0 || !next;
      if (end) {
        for (const z of [-deep, deep])
          edge(at(here.left, z), at(here.right, z), 1);
        for (const side of [here.left, here.right])
          edge(at(side, -deep), at(side, deep), 1);
        face(
          at(here.left, -deep),
          at(here.right, -deep),
          at(here.right, deep),
          at(here.left, deep),
        );
      }
      if (!next) return;
      for (const z of [-deep, deep]) {
        edge(at(here.left, z), at(next.left, z), 1);
        edge(at(here.right, z), at(next.right, z), 1);
        face(
          at(here.left, z),
          at(next.left, z),
          at(next.right, z),
          at(here.right, z),
        );
      }
      for (const side of ["left", "right"] as const)
        face(
          at(here[side], -deep),
          at(next[side], -deep),
          at(next[side], deep),
          at(here[side], deep),
        );
    });
  };
  /** A box around `middle`; `half` is half its size each way. */
  const box = ([x, y, z]: Point, [w, h, d]: Point) => {
    const corner = (i: number): Point => [
      x + (i & 1 ? w : -w),
      y + (i & 2 ? h : -h),
      z + (i & 4 ? d : -d),
    ];
    for (let i = 0; i < 8; i++)
      for (const bit of [1, 2, 4])
        if (!(i & bit)) edge(corner(i), corner(i | bit));
    for (const [a, b, c, e] of [
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 3, 7, 5],
    ] as const)
      face(corner(a), corner(b), corner(c), corner(e));
  };
  return { edge, face, sign, box };
}
type Pen = ReturnType<typeof createPen>;

const mirrored = (path: readonly (readonly [number, number])[]) =>
  path.map(([x, y]) => [-x, y] as const);

/** One half of `{ }`: two arms that bend into a point in the middle. */
const BRACE = [-1, 1].flatMap((side) => {
  const arm = [
    [0.52, 1.05],
    [0.72, 1.0],
    [0.82, 0.86],
    [0.84, 0.66],
    [0.84, 0.36],
    [0.9, 0.16],
    [1.06, 0.03],
  ].map(([x = 0, y = 0]) => [x, y * -side] as const);
  return side < 0 ? arm : arm.reverse();
});

const braces = ({ sign }: Pen) => {
  sign(BRACE);
  sign(mirrored(BRACE));
};

const tag = ({ sign }: Pen) => {
  const angle = [
    [0.66, 0.72],
    [1.36, 0],
    [0.66, -0.72],
  ] as const;
  sign(angle);
  sign(mirrored(angle));
  sign([
    [-0.26, -0.86],
    [0.26, 0.86],
  ]);
};

const ROUND = 28;
const around = (i: number, r: number, y: number): Point => {
  const angle = (i / ROUND) * Math.PI * 2;
  return [Math.cos(angle) * r, y, Math.sin(angle) * r];
};

const database = ({ edge, face }: Pen) => {
  for (const middle of [-0.8, 0, 0.8]) {
    const [low, high] = [middle - 0.32, middle + 0.32];
    for (let i = 0; i < ROUND; i++) {
      for (const y of [low, high])
        edge(around(i, 0.95, y), around(i + 1, 0.95, y));
      edge(around(i, 0.72, high), around(i + 1, 0.72, high));
      face(
        around(i, 0.95, low),
        around(i + 1, 0.95, low),
        around(i + 1, 0.95, high),
        around(i, 0.95, high),
      );
      face(
        around(i, 0.95, high),
        around(i + 1, 0.95, high),
        around(i + 1, 0, high),
        around(i, 0, high),
      );
    }
    // A lamp on every disk.
    edge(around(6.6, 0.97, middle), around(7.4, 0.97, middle), 2);
  }
};

const servers = ({ edge, box }: Pen) => {
  for (const [i, y] of [-0.84, -0.28, 0.28, 0.84].entries()) {
    box([0, y, 0], [1.1, 0.22, 0.75]);
    for (const lamp of [0, 1, 2])
      edge(
        [0.62 + lamp * 0.15, y, 0.77],
        [0.68 + lamp * 0.15, y, 0.77],
        2 + ((i + lamp) % 3),
      );
    for (const slot of [0, 1, 2, 3, 4])
      edge(
        [-0.9 + slot * 0.2, y - 0.1, 0.77],
        [-0.9 + slot * 0.2, y + 0.1, 0.77],
      );
  }
};

const cubes = ({ box }: Pen) => {
  const half: Point = [0.42, 0.42, 0.42];
  for (const [x, y, z] of [
    [-0.46, -0.46, 0.46],
    [0.46, -0.46, 0.46],
    [-0.46, -0.46, -0.46],
    [0.46, -0.46, -0.46],
    [-0.46, 0.46, -0.46],
    [0.46, 0.46, -0.46],
    [-0.46, 0.46, 0.46],
  ] as const)
    box([x, y, z], half);
};

const terminal = ({ edge, box, sign }: Pen) => {
  box([0, 0, 0], [1.4, 0.98, 0.07]);
  edge([-1.4, 0.68, 0.08], [1.4, 0.68, 0.08]);
  for (const x of [-1.24, -1.08, -0.92])
    edge([x, 0.83, 0.08], [x + 0.05, 0.83, 0.08], 2);
  sign(
    [
      [-1.05, 0.35],
      [-0.68, 0.02],
      [-1.05, -0.31],
    ],
    0.12,
  );
  edge([-0.45, -0.31, 0.12], [0.05, -0.31, 0.12], 3);
  for (const [y, long] of [
    [0.32, 0.8],
    [0.1, 1.3],
    [-0.12, 0.6],
  ] as const)
    edge([-0.3, y, 0.09], [-0.3 + long, y, 0.09], 1);
};

/** A line of work that splits off and comes back: commits on a branch. */
const branch = ({ edge }: Pen) => {
  const ring = (x: number, y: number) => {
    for (let i = 0; i < 16; i++) {
      const [a, b] = [i, i + 1].map((n): Point => {
        const angle = (n / 16) * Math.PI * 2;
        return [x + Math.cos(angle) * 0.17, y + Math.sin(angle) * 0.17, 0];
      });
      if (a && b) edge(a, b, 1);
    }
  };
  const path = (points: readonly (readonly [number, number])[]) => {
    points.slice(1).forEach(([x, y], i) => {
      const [px, py] = points[i] ?? [x, y];
      edge([px, py, 0], [x, y, 0], 1);
    });
  };
  for (const y of [-1.25, -0.3, 1.25]) ring(-0.5, y);
  for (const y of [-0.1, 0.62]) ring(0.6, y);
  path([
    [-0.5, -1.08],
    [-0.5, -0.47],
  ]);
  path([
    [-0.5, -0.13],
    [-0.5, 1.08],
  ]);
  const bend = (from: number, to: number) =>
    Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const ease = t * t * (3 - 2 * t);
      return [-0.5 + ease * 1.1, from + (to - from) * t] as const;
    });
  path(bend(-1.08, -0.27));
  path([
    [0.6, 0.07],
    [0.6, 0.45],
  ]);
  path(bend(1.2, 0.79));
};

const MAKERS = { braces, tag, database, servers, cubes, terminal, branch };
export type ThingName = keyof typeof MAKERS;

/** Everything of the scene; the number of a thing is its place in the list. */
export function buildThings(names: readonly ThingName[]): Things {
  const things: Things = { edges: [], faces: [] };
  names.forEach((name, i) => {
    MAKERS[name](createPen(things, i));
  });
  return things;
}
