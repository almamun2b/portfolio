// © Md Abdul Mamun

import { seeds, type Layer } from "./gl-scene";

// The country the flock of "Murmuration" flies over: a night sky, mountains
// folded from paper like the birds, and still water in which they are seen
// again. It is barely there: it gives the empty parts of the page a place, and
// leaves the eye to the flock.

/** The height of the water. */
const SHORE = -17;

interface Peak {
  x: number;
  z: number;
  high: number;
  /** How far its feet go. */
  wide: number;
}

/** Two massifs of unequal size with open country between them, and hills far off. */
const PEAKS: readonly Peak[] = [
  { x: 40, z: -44, high: 21, wide: 27 },
  { x: 57, z: -50, high: 16, wide: 24 },
  { x: 23, z: -38, high: 10, wide: 17 },
  { x: 82, z: -42, high: 13, wide: 24 },
  { x: -46, z: -48, high: 17, wide: 25 },
  { x: -64, z: -40, high: 12, wide: 20 },
  { x: -30, z: -40, high: 8, wide: 15 },
  { x: -92, z: -46, high: 15, wide: 26 },
  { x: -8, z: -70, high: 12, wide: 24 },
  { x: 10, z: -66, high: 9, wide: 20 },
  { x: -26, z: -72, high: 11, wide: 22 },
  { x: 112, z: -48, high: 17, wide: 28 },
  { x: -122, z: -46, high: 14, wide: 26 },
];

const GRID = { left: -140, right: 140, near: -20, far: -86, step: 5.5 };

/**
 * The mountains as triangles, the nearest first: x, height over the water, z.
 * They are cut coarsely on purpose, so that every fold is seen.
 */
export function foldedMountains(): Float32Array {
  const { left, right, near, far, step } = GRID;
  const across = Math.round((right - left) / step);
  const back = Math.round((near - far) / step);
  const random = seeds((across + 1) * (back + 1), 3);
  const corner = (i: number, j: number): [number, number, number] => {
    const [a = 0, b = 0, c = 0] = random.subarray((j * (across + 1) + i) * 3);
    const x = left + (i + (j % 2) * 0.5 + (a - 0.5) * 0.62) * step;
    const z = near - (j + (b - 0.5) * 0.62) * step;
    const high = Math.max(
      ...PEAKS.map((peak) => {
        const off = Math.hypot(x - peak.x, (z - peak.z) * 1.15) / peak.wide;
        return peak.high * (1 - off);
      }),
    );
    // Below the water it is cut off there: a shore, and not a wall.
    return [x, high > 0 ? high * (0.8 + 0.36 * c) : -0.01, z];
  };
  const triangles: number[] = [];
  for (let j = 0; j < back; j++)
    for (let i = 0; i < across; i++) {
      const [a, b] = [corner(i, j), corner(i + 1, j)];
      const [c, d] = [corner(i, j + 1), corner(i + 1, j + 1)];
      const pair = j % 2 ? [a, b, d, a, d, c] : [a, b, c, b, d, c];
      for (let n = 0; n < 6; n += 3) {
        const three = pair.slice(n, n + 3);
        if (three.some(([, high]) => high > 0)) triangles.push(...three.flat());
      }
    }
  return Float32Array.from(triangles);
}

const LAND = /* glsl */ `
/** This country stays level: only the flock is seen from a camera that leans. */
vec3 toLand(vec3 p) {
  float wide = smoothstep(0.4, 1.4, uScreen.x);
  p.x = p.x * mix(0.62, 1.0, wide) - mix(7.0, 4.0, wide);
  // The water comes up a little as the page is read, and stays there.
  p.y += ${SHORE.toFixed(1)} + 4.0 * (1.0 - exp(-uScroll * 0.4));
  p.xz *= turn(uView.x * 0.55);
  p.z -= 34.0;
  return p;
}
`;

const MOUNTAIN: Pick<Layer, "vertex" | "fragment"> = {
  vertex: /* glsl */ `
in vec3 aCorner;
in float aSide; // 1 for the mountains, -1 for their image in the water
out vec3 vPlace;
out vec3 vSeen;
flat out float vSide;
flat out float vTime;
flat out float vLevel;
${LAND}
void main() {
  vPlace = aCorner;
  vSide = aSide;
  vTime = uTime;
  // On a narrow page they take up more of it.
  vLevel = mix(0.8, 1.0, smoothstep(0.4, 1.4, uScreen.x));
  vSeen = toLand(aCorner * vec3(1.0, aSide, 1.0));
  gl_Position = toScreen(vSeen);
}
`,
  fragment: /* glsl */ `
in vec3 vPlace;
in vec3 vSeen;
flat in float vSide;
flat in float vTime;
flat in float vLevel;
void main() {
  // Every triangle is flat, so its slope is the same all over it.
  vec3 slope = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
  slope *= sign(slope.y + 0.0001);
  float day = clamp(dot(slope, normalize(vec3(-0.72, 0.42, 0.55))), 0.0, 1.0);
  float tone = mix(0.8 - 0.75 * day, 0.05 + 1.75 * day * day * day, uDark);
  // The feet stand in mist, and what is far away is mist for the most part.
  float distance_ = smoothstep(-66.0, -112.0, vSeen.z);
  float light = tone * mix(0.25, 1.0, smoothstep(0.0, 9.0, vPlace.y)) * mix(mix(0.085, 0.048, uDark), mix(0.03, 0.022, uDark), distance_);
  light += 0.004 * exp(-vPlace.y * 0.5);
  if (vSide < 0.0) {
    // The water takes most of it, and more the deeper; slow ripples part it.
    float ripple = sin(vPlace.y * 5.0 + sin(vPlace.x * 0.35 + vTime * 0.3) * 1.4 - vTime * 0.7);
    light *= 0.8 * exp(-vPlace.y * 0.07) * (0.68 + 0.32 * ripple);
  }
  color = ink(mix(uA, uB, 0.25 + 0.6 * distance_), light * vLevel);
}
`,
};

const STAR: Pick<Layer, "vertex" | "fragment"> = {
  vertex: /* glsl */ `
in vec2 aCorner;
in vec4 aStar; // place, size, chance
out vec2 vAt;
out float vLight;
void main() {
  // Large ones are nearer: they rise a little faster with the page.
  float near = aStar.z * aStar.z * aStar.z;
  vec2 at = vec2(aStar.x + uView.x * 0.2 * (1.0 + near), aStar.y + uScroll * mix(0.035, 0.09, near) + uTime * 0.0006);
  at = fract(at) * 2.0 - 1.0;
  at.y = at.y * 0.72 + 0.32;
  float size = mix(1.0, 2.7, near) * max(1.0, uScreen.w / 900.0);
  gl_Position = vec4(at + aCorner * size / uScreen.zw * 2.0, 0.9999, 1.0);
  vAt = aCorner;
  float twinkle = 0.75 + 0.25 * sin(uTime * (0.35 + aStar.w) + aStar.w * 60.0);
  // They come out of the haze over the land, and go before they leave the page.
  vLight = mix(0.3, 0.85, near) * twinkle * smoothstep(-0.4, 0.1, at.y) * smoothstep(1.04, 0.94, at.y);
}
`,
  fragment: /* glsl */ `
in vec2 vAt;
in float vLight;
void main() {
  color = ink(mix(uB, uC, 0.5), smoothstep(1.0, 0.2, length(vAt)) * vLight * mix(0.7, 1.0, uDark));
}
`,
};

/** Short, flat lines of light on the water: the stars that are seen again. */
const GLINT: Pick<Layer, "vertex" | "fragment"> = {
  vertex: /* glsl */ `
in vec2 aCorner;
in vec4 aGlint;
out vec2 vAt;
out float vLight;
${LAND}
void main() {
  float z = mix(-26.0, 14.0, aGlint.y * aGlint.y);
  vec3 seen = toLand(vec3((aGlint.x * 2.0 - 1.0) * (40.0 - z) * 0.62 * uScreen.x + 4.0, 0.0, z));
  vec4 at = toScreen(seen);
  at.xy += aCorner * vec2(mix(0.5, 1.7, aGlint.z) * uScreen.y / uScreen.x, 1.1 / uScreen.w * at.w * 1.2);
  gl_Position = at;
  vAt = aCorner;
  float alive = sin(uTime * (0.25 + 0.4 * aGlint.w) + aGlint.w * 90.0);
  vLight = 0.17 * smoothstep(0.1, 1.0, alive);
}
`,
  fragment: /* glsl */ `
in vec2 vAt;
in float vLight;
void main() {
  color = ink(mix(uB, uC, 0.4), (1.0 - vAt.x * vAt.x) * smoothstep(1.0, 0.3, abs(vAt.y)) * vLight);
}
`,
};

const SQUARE = {
  name: "aCorner",
  size: 2,
  data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
};

/** Everything behind the flock. */
export function duskLayers(narrow: boolean): Layer[] {
  return [
    {
      ...MOUNTAIN,
      shape: { name: "aCorner", size: 3, data: foldedMountains() },
      copies: { name: "aSide", size: 1, data: new Float32Array([1, -1]) },
      mode: "triangles",
      solid: true,
    },
    {
      ...STAR,
      shape: SQUARE,
      copies: { name: "aStar", size: 4, data: seeds(narrow ? 90 : 230, 4) },
      mode: "strip",
      solid: true,
    },
    {
      ...GLINT,
      shape: SQUARE,
      copies: { name: "aGlint", size: 4, data: seeds(narrow ? 40 : 90, 4) },
      mode: "strip",
    },
  ];
}
