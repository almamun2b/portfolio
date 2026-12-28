// © Md Abdul Mamun

import { band, seeds, type Layer } from "./gl-scene";
import { THREAD } from "./web";

// The star chart behind the instrument of "Orrery": the northern sky as it
// stands engraved on an old planisphere, with the Pole Star in the middle. The
// figures are the real ones, from the places of their brightest stars. It turns
// around the pole, as the sky does, and a little further as the page is read.

/** Right ascension in hours, and declination in degrees. */
type Star = readonly [hours: number, degrees: number];
interface Figure {
  stars: readonly Star[];
  /** Which stars a line goes through, in order. */
  lines: readonly (readonly number[])[];
}

// prettier-ignore
export const FIGURES: Readonly<Record<string, Figure>> = {
  ursaMajor: {
    stars: [[11.06, 61.8], [11.03, 56.4], [11.9, 53.7], [12.26, 57], [12.9, 56], [13.4, 54.9], [13.79, 49.3]],
    lines: [[3, 0, 1, 2, 3, 4, 5, 6]],
  },
  ursaMinor: {
    stars: [[2.53, 89.3], [17.54, 86.6], [16.77, 82], [15.73, 77.8], [14.85, 74.2], [15.35, 71.8], [16.29, 75.8]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 3]],
  },
  cassiopeia: {
    stars: [[0.15, 59.2], [0.68, 56.5], [0.95, 60.7], [1.43, 60.2], [1.91, 63.7]],
    lines: [[0, 1, 2, 3, 4]],
  },
  cepheus: {
    stars: [[21.31, 62.6], [21.48, 70.6], [23.66, 77.6], [22.83, 66.2], [22.18, 58.2]],
    lines: [[0, 1, 2, 3, 4, 0], [1, 3]],
  },
  draco: {
    stars: [
      [17.94, 51.5], [17.51, 52.3], [17.54, 55.2], [17.89, 56.9], [19.21, 67.7], [17.15, 65.7],
      [16.4, 61.5], [16.03, 58.6], [15.42, 59], [14.07, 64.4], [12.56, 69.8], [11.52, 69.3],
    ],
    lines: [[3, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  },
  cygnus: {
    stars: [[20.69, 45.3], [20.37, 40.3], [19.94, 35.1], [19.51, 28], [20.77, 34], [19.75, 45.1]],
    lines: [[0, 1, 2, 3], [4, 1, 5]],
  },
  lyra: {
    stars: [[18.62, 38.8], [18.75, 37.6], [18.83, 33.4], [18.98, 32.7], [18.91, 36.9]],
    lines: [[0, 1, 2, 3, 4, 1]],
  },
  perseus: {
    stars: [[3.08, 53.5], [3.41, 49.9], [3.72, 47.8], [3.96, 40], [3.9, 31.9], [3.14, 41]],
    lines: [[0, 1, 2, 3, 4], [1, 5]],
  },
  auriga: {
    stars: [[5.28, 46], [5.99, 44.9], [5.99, 37.2], [5.44, 28.6], [4.95, 33.2]],
    lines: [[0, 1, 2, 3, 4, 0]],
  },
  andromeda: {
    stars: [[0.14, 29.1], [0.66, 30.9], [1.16, 35.6], [2.07, 42.3], [23.06, 28.1], [23.08, 15.2], [0.22, 15.2]],
    lines: [[3, 2, 1, 0, 4, 5, 6, 0]],
  },
  bootes: {
    stars: [[14.26, 19.2], [14.75, 27.1], [15.26, 33.3], [15.03, 40.4], [14.53, 38.3], [14.53, 30.4]],
    lines: [[0, 1, 2, 3, 4, 5, 0]],
  },
  crown: {
    stars: [[15.55, 31.4], [15.46, 29.1], [15.58, 26.7], [15.71, 26.3], [15.83, 26.1], [15.96, 26.9]],
    lines: [[0, 1, 2, 3, 4, 5]],
  },
  hercules: {
    stars: [[17.25, 36.8], [16.71, 38.9], [16.69, 31.6], [17, 30.9], [16.5, 21.5], [17.25, 24.8]],
    lines: [[3, 0, 1, 2, 3, 5], [2, 4]],
  },
  leo: {
    stars: [
      [10.14, 12], [10.12, 16.8], [10.33, 19.8], [10.28, 23.4], [9.88, 26], [9.76, 23.8],
      [11.24, 20.5], [11.82, 14.6], [11.24, 15.4],
    ],
    lines: [[5, 4, 3, 2, 1, 0, 8, 7, 6, 2], [6, 8]],
  },
  gemini: {
    stars: [[7.58, 31.9], [6.73, 25.1], [6.38, 22.5], [7.76, 28], [7.34, 22], [7.07, 20.6], [6.63, 16.4]],
    lines: [[2, 1, 0, 3, 4, 5, 6]],
  },
  taurus: {
    stars: [[5.44, 28.6], [4.48, 19.2], [4.33, 15.6], [4.6, 16.5], [5.63, 21.1], [4.01, 12.5]],
    lines: [[0, 1, 2, 3, 4], [2, 5]],
  },
  orion: {
    stars: [[5.92, 7.4], [5.42, 6.3], [5.53, -0.3], [5.6, -1.2], [5.68, -1.9], [5.8, -9.7], [5.24, -8.2]],
    lines: [[0, 1, 2, 3, 4, 0], [4, 5, 6, 2]],
  },
  aquila: {
    stars: [[19.85, 8.9], [19.77, 10.6], [19.92, 6.4], [19.09, 13.9], [19.42, 3.1], [20.19, -0.8]],
    lines: [[3, 1, 0, 2, 5], [0, 4]],
  },
};

/** How far from the pole one degree is on the chart. */
const DEGREE = 0.62;

/** A star's place on the chart, the pole in the middle. */
export function toChart([hours, degrees]: Star): [x: number, y: number] {
  // Clockwise: that is how it looks from the ground, facing north.
  const angle = (-hours / 24) * Math.PI * 2;
  const far = (90 - degrees) * DEGREE;
  return [Math.cos(angle) * far, Math.sin(angle) * far];
}

const CHART = /* glsl */ `
/** From the chart, which is flat, into space. */
vec3 onChart(vec2 at) {
  vec3 p = vec3(at, 0.0);
  p.xy *= turn(0.6 - uTime * 0.007 - uScroll * 0.09);
  p.yz *= turn(-0.42);
  p.xz *= turn(0.3);
  // Beside the instrument on a wide screen, and above it on a narrow one.
  float wide = smoothstep(0.8, 1.5, uScreen.x);
  return p + mix(vec3(-3.0, 13.0, -22.0), vec3(-19.0, -3.0, -22.0), wide);
}
/** Fainter behind the instrument, which is what the eye should find first. */
float clearOf(vec3 seen) {
  float wide = smoothstep(0.8, 1.5, uScreen.x);
  vec3 middle = toCamera(mix(vec3(3.0, -7.0, 0.0), vec3(11.5, -1.0, 0.0), wide));
  float off = distance(seen.xy / -seen.z, middle.xy / -middle.z) * uView.z;
  return mix(0.25, 1.0, smoothstep(6.0, 17.0, off));
}
`;

const LINE_FRAGMENT = /* glsl */ `
in float vSide;
in float vLight;
void main() {
  color = ink(mix(uA, uB, 0.55), smoothstep(1.0, 0.2, abs(vSide)) * vLight);
}
`;

const FIGURE_LINE = /* glsl */ `
in vec2 aAlong;
in vec4 aEnds;
out float vSide;
out float vLight;
${CHART}${THREAD}
void main() {
  // A line stops short of its stars, as on an engraving.
  vec2 way = aEnds.zw - aEnds.xy;
  vec2 gap = way / max(length(way), 0.001) * min(0.7, length(way) * 0.2);
  vec3 a = toCamera(onChart(aEnds.xy + gap)), b = toCamera(onChart(aEnds.zw - gap));
  gl_Position = thread(a, b, aAlong.x, aAlong.y, 1.7);
  vSide = aAlong.y;
  vLight = 0.46 * clearOf(mix(a, b, aAlong.x));
}
`;

/** The circles of the chart, and the hours around the pole. */
const GRID_LINE = /* glsl */ `
in vec2 aAlong;
in vec4 aLine; // a circle: declination, lean, light, 0; an hour: hour, 0, light, 1
out float vSide;
out float vLight;
${CHART}${THREAD}
vec2 gridAt(float along) {
  if (aLine.w > 0.5) {
    float angle = -aLine.x / 24.0 * TAU;
    return vec2(cos(angle), sin(angle)) * mix(10.0, 100.0, along) * ${DEGREE.toFixed(2)};
  }
  float angle = -along * TAU;
  // The path of the sun leans against the equator: a circle off the middle.
  float degrees_ = aLine.x + degrees(atan(tan(radians(aLine.y)) * sin(along * TAU)));
  return vec2(cos(angle), sin(angle)) * (90.0 - degrees_) * ${DEGREE.toFixed(2)};
}
void main() {
  vec3 a = toCamera(onChart(gridAt(aAlong.x))), b = toCamera(onChart(gridAt(aAlong.x + 0.004)));
  gl_Position = thread(a, b, 0.0, aAlong.y, 1.6);
  vSide = aAlong.y;
  vLight = aLine.z * clearOf(a);
}
`;

const STAR = {
  vertex: /* glsl */ `
in vec2 aCorner;
in vec4 aStar; // place, size, chance
out vec2 vAt;
out float vLight;
${CHART}
void main() {
  vec3 seen = toCamera(onChart(aStar.xy));
  float near = nearHand(seen, 5.0);
  float size = max(aStar.z * (1.0 + 0.4 * near), 1.4 * -seen.z / (uScreen.y * uScreen.w));
  gl_Position = toScreen(seen + vec3(aCorner * size, 0.0));
  vAt = aCorner;
  float twinkle = 0.8 + 0.2 * sin(uTime * (0.4 + aStar.w) + aStar.w * 60.0);
  vLight = mix(0.45, 0.95, smoothstep(0.1, 0.36, aStar.z)) * twinkle * mix(0.5, 1.0, clearOf(seen)) + near * 0.2;
}
`,
  fragment: /* glsl */ `
in vec2 vAt;
in float vLight;
void main() {
  color = ink(mix(uB, uC, 0.5), smoothstep(1.0, 0.55, length(vAt)) * vLight);
}
`,
};

/** The two ends of every line of every figure. */
export function figureLines(): Float32Array {
  const ends = Object.values(FIGURES).flatMap(({ stars, lines }) =>
    lines.flatMap((line) =>
      line.slice(1).flatMap((to, i) => {
        const [a, b] = [stars[line[i] ?? 0], stars[to]];
        return a && b ? [...toChart(a), ...toChart(b)] : [];
      }),
    ),
  );
  return Float32Array.from(ends);
}

/** The stars of the figures, and small ones between them. */
function allStars(small: number): Float32Array {
  const random = seeds(small, 4);
  const figures = Object.values(FIGURES).flatMap(({ stars }) =>
    stars.flatMap((star, i) => [
      ...toChart(star),
      i % 3 === 0 ? 0.36 : 0.27,
      (star[0] * 7.3) % 1,
    ]),
  );
  const others = Array.from({ length: small }, (_, i) => {
    const [hour = 0, far = 0, size = 0, own = 0] = random.subarray(i * 4);
    // As many near the pole as elsewhere, for the same piece of the chart.
    const place = toChart([hour * 24, 90 - Math.sqrt(far) * 125]);
    return [...place, 0.09 + size * size * 0.11, own];
  });
  return Float32Array.from([...figures, ...others.flat()]);
}

const GRID = [
  [66.6, 0, 0.3, 0],
  [23.4, 0, 0.28, 0],
  [0, 0, 0.36, 0],
  [0, 23.4, 0.28, 0],
  ...Array.from({ length: 12 }, (_, i) => [i * 2, 0, 0.15, 1]),
];

/** The chart, to be drawn before the instrument. */
export function chartLayers(narrow: boolean): Layer[] {
  return [
    {
      vertex: GRID_LINE,
      fragment: LINE_FRAGMENT,
      shape: { name: "aAlong", size: 2, data: band(narrow ? 90 : 160) },
      copies: { name: "aLine", size: 4, data: Float32Array.from(GRID.flat()) },
      mode: "strip",
    },
    {
      vertex: FIGURE_LINE,
      fragment: LINE_FRAGMENT,
      shape: { name: "aAlong", size: 2, data: band(1) },
      copies: { name: "aEnds", size: 4, data: figureLines() },
      mode: "strip",
    },
    {
      ...STAR,
      shape: {
        name: "aCorner",
        size: 2,
        data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      },
      copies: { name: "aStar", size: 4, data: allStars(narrow ? 160 : 340) },
      mode: "strip",
    },
  ];
}
