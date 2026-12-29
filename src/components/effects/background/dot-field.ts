// © Md Abdul Mamun

import { seeds, type Layer } from "./gl-scene";
import { SPOT, toPlace, type Spot } from "./hanging";
import { HANG } from "./web";

// The space around the cube of "Dot cube": loose dots that go far into the
// distance, and a few small cubes of dots hanging among them, so that no side
// of the page is empty. When the large cube turns inside out, a wave leaves it
// and runs through all of this: the dots light up and give way as it passes,
// and the small cubes take a breath.

/** Dots along an edge of a small cube. */
const SIDE = 6;
/** The space the loose dots live in. It repeats downwards. */
const HEIGHT = 44;

export const TURNING = /* glsl */ `
/** Counts the turns of the large cube, inside out and back: 1 for each. */
float turning() {
  return uTime / 16.0 + uScroll * 0.45;
}
/** Where the large cube is: beside the text, first on one side and then on the
    other. A phone has no room beside it, so there it is below. */
vec2 beside() {
  float wide = smoothstep(0.8, 1.5, uScreen.x);
  return vec2(5.4 * wide, -3.4 * (1.0 - wide)) * cos(uScroll * 0.75);
}
`;

const WAVE = /* glsl */ `
${TURNING}
/** How much of the wave is at a place the camera sees, from 0 to 1. */
float wave(vec3 seen) {
  float gone = (fract(turning()) - 0.45) / 0.55;
  float off = distance(seen, vec3(beside(), -uView.z)) - gone * 46.0;
  return exp(-off * off / 16.0) * smoothstep(0.0, 0.1, gone) * (1.0 - gone);
}
`;

const FRAGMENT = /* glsl */ `
in vec2 vAt;
in float vHue;
in float vLight;
void main() {
  float cover = smoothstep(1.2, 0.8, length(vAt)) * vLight * uCalm;
  color = vec4(mix(uA, uB, vHue) * cover, cover);
}
`;

const LOOSE = /* glsl */ `
in vec2 aCorner;
in vec4 aSeed;
out vec2 vAt;
out float vHue;
out float vLight;
${HANG}${WAVE}
void main() {
  // Far away more of the space is in sight, so it is wider there.
  float z = mix(2.0, -34.0, sqrt(aSeed.z));
  float reach = (uView.z - z) / uScreen.y * uScreen.x * 1.15;
  vec3 p = vec3((aSeed.x * 2.0 - 1.0) * reach, (aSeed.y - 0.5) * ${HEIGHT.toFixed(1)}, z);
  p += 0.5 * sin(uTime * (0.1 + 0.1 * aSeed.w) + aSeed.wxy * TAU * 3.0);
  p.y = hang(p.y, ${HEIGHT.toFixed(1)});
  vec3 seen = toCamera(p);
  float near = nearHand(seen, 2.4);
  float lit = wave(seen);
  seen += normalize(seen - vec3(beside(), -uView.z)) * lit * 0.7;
  float depth = smoothstep(-48.0, -10.0, seen.z);
  float size = mix(0.045, 0.1, aSeed.w * aSeed.w) * (1.0 + 0.5 * lit + near);
  size = max(size, 1.5 * -seen.z / (uScreen.y * uScreen.w));
  gl_Position = toScreen(seen + vec3(aCorner * size * 1.5, 0.0));
  vAt = aCorner * 1.5;
  vHue = aSeed.w;
  vLight = mix(0.16, 0.34, depth) + 0.2 * lit + 0.12 * near;
}
`;

/** Where the small cubes hang: mostly where the large one is not. */
const SPOTS: readonly Spot[] = [
  { x: -0.7, y: 0.6, z: -5, size: 2.1 },
  { x: -0.3, y: -7.5, z: -14, size: 2.2 },
  { x: 0.74, y: -13, z: -5, size: 2.1 },
  { x: 0.36, y: -20.5, z: -14, size: 2.3 },
  { x: -0.76, y: 26.5, z: -5, size: 2.1 },
  { x: -0.3, y: 18.5, z: -14, size: 2.2 },
  { x: 0.78, y: 17, z: -7, size: 2 },
];

const SMALL = /* glsl */ `
in vec2 aCorner;
in vec4 aDot; // its place in the cube, and which cube
out vec2 vAt;
out float vHue;
out float vLight;
const vec4 PLACES[${String(SPOTS.length)}] = vec4[](${SPOTS.map(
  (spot) =>
    `vec4(${[...toPlace(spot), spot.size].map((n) => n.toFixed(2)).join(", ")})`,
).join(", ")});
${HANG}${SPOT}${WAVE}
void main() {
  vec4 at = PLACES[int(aDot.w + 0.5)];
  float own = fract(at.x * 0.37 + at.y * 0.71) * TAU;
  vec4 here = spot(at.xyz, own);
  float lit = wave(toCamera(here.xyz));
  vec3 p = aDot.xyz * fit(at.w) * (1.0 - 0.3 * lit);
  // They turn the other way than the large one, each from an angle of its own.
  p.yz *= turn(0.5 + own - uTime * 0.05 - uScroll * 0.4);
  p.xz *= turn(0.7 + own * 2.0 - uTime * 0.08 - uScroll * 0.6);
  vec3 seen = toCamera(here.xyz + p);
  float size = max(0.075, 1.5 * -seen.z / (uScreen.y * uScreen.w));
  gl_Position = toScreen(seen + vec3(aCorner * size * 1.5, 0.0));
  vAt = aCorner * 1.5;
  vHue = 0.5 + 0.5 * sin(own + p.y * 0.4);
  float depth = smoothstep(-34.0, -16.0, seen.z);
  // It fades where it would hang behind the large cube: two would be a tangle.
  vec3 middle = toCamera(here.xyz);
  float apart = smoothstep(5.0, 8.5, distance(middle.xy * uView.z / -middle.z, beside()));
  // The far side of each is fainter, or it would look flat.
  vLight = mix(0.2, 0.34, depth) * mix(0.45, 1.1, smoothstep(-1.6, 1.6, p.z)) + 0.15 * lit + 0.08 * here.w;
  // On a phone all of it is behind the text.
  vLight *= apart * mix(0.7, 1.0, smoothstep(0.8, 1.5, uScreen.x));
}
`;

const CORNERS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const corner = { name: "aCorner", size: 2, data: CORNERS };

/** The dots of the faces of a cube, from -1 to 1, each one once. */
export function hollowCube(side: number): [number, number, number][] {
  const all = Array.from({ length: side ** 3 }, (_, i) =>
    [i % side, Math.floor(i / side) % side, Math.floor(i / side ** 2)].map(
      (n) => (n / (side - 1)) * 2 - 1,
    ),
  );
  return all.flatMap(([x = 0, y = 0, z = 0]) =>
    Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === 1 ? [[x, y, z]] : [],
  );
}

/** What is behind the large cube, to be drawn before it. */
export function fieldLayers(narrow: boolean): Layer[] {
  return [
    {
      vertex: LOOSE,
      fragment: FRAGMENT,
      shape: corner,
      copies: { name: "aSeed", size: 4, data: seeds(narrow ? 220 : 520, 4) },
      mode: "strip",
    },
    {
      vertex: SMALL,
      fragment: FRAGMENT,
      shape: corner,
      copies: {
        name: "aDot",
        size: 4,
        data: Float32Array.from(
          SPOTS.flatMap((_, i) =>
            hollowCube(SIDE).flatMap((dot) => [...dot, i]),
          ),
        ),
      },
      mode: "strip",
    },
  ];
}
