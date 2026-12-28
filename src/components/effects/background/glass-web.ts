// © Md Abdul Mamun

import { createLayers, type Layer } from "./gl-scene";
import {
  hangingLayers,
  SPOT,
  toPlace,
  type Hanging,
  type Spot,
} from "./hanging";
import type { CreateScene } from "./stage";
import { HANG, WEB_DISTANCE, webLayers } from "./web";

// Glass web: the drifting dots and their web, with simple shapes of thin, clear
// glass hanging in it: cubes, hexagons, pyramids, rings and a few bubbles.

const SOLIDS: readonly Hanging[] = [
  { thing: "hexagon", x: 0.78, y: 4.4, z: -4, size: 1.35 },
  { thing: "cube", x: -0.78, y: -5.4, z: -4, size: 1.35 },
  { thing: "pyramid", x: 0.86, y: -6.6, z: -6, size: 1.6 },
  { thing: "octahedron", x: -0.3, y: 11.5, z: -14, size: 1.9 },
  // Further down the page.
  { thing: "pyramid", x: -0.74, y: -14.5, z: -5, size: 1.5 },
  { thing: "cube", x: 0.8, y: -15, z: -8, size: 1.6 },
  { thing: "hexagon", x: -0.84, y: -24, z: -7, size: 1.6 },
  { thing: "octahedron", x: 0.74, y: -25, z: -4, size: 1.2 },
  { thing: "cube", x: -0.8, y: 21, z: -6, size: 1.4 },
  { thing: "pyramid", x: 0.3, y: 23.5, z: -13, size: 2 },
  { thing: "hexagon", x: 0.8, y: 15.5, z: -5, size: 1.3 },
];

const RING = 0;
const BUBBLE = 1;
const ROUND: readonly (Spot & { kind: number })[] = [
  { kind: RING, x: 0.22, y: -8.5, z: -9, size: 2.3 },
  { kind: BUBBLE, x: 0.48, y: 8.2, z: -6, size: 0.55 },
  { kind: BUBBLE, x: -0.5, y: -9.6, z: -5, size: 0.42 },
  { kind: RING, x: -0.86, y: 12, z: -16, size: 3 },
  { kind: RING, x: 0.62, y: -20.5, z: -12, size: 2.6 },
  { kind: BUBBLE, x: -0.62, y: -19, z: -3, size: 0.5 },
  { kind: RING, x: -0.4, y: 26, z: -10, size: 2.2 },
  { kind: BUBBLE, x: 0.72, y: 20, z: -8, size: 0.6 },
];

const VERTEX = /* glsl */ `
in vec2 aGrid; // around and across the surface, from 0 to 1
in vec4 aThing; // place, and kind * 10 + size
out vec3 vNormal;
out vec3 vSeen;
out float vAround;
out float vLight;
${HANG}${SPOT}
void main() {
  bool ring = aThing.w < 10.0;
  float size = fit(mod(aThing.w, 10.0));
  float own = fract(aThing.x * 0.37 + aThing.y * 0.71) * TAU;
  vec4 here = spot(aThing.xyz, own);
  float a = aGrid.x * TAU, b = aGrid.y * (ring ? TAU : TAU * 0.5);
  vec3 out_ = vec3(cos(a), sin(a), 0.0);
  vec3 normal = ring
    ? out_ * cos(b) + vec3(0.0, 0.0, sin(b))
    : vec3(sin(b) * cos(a), cos(b), sin(b) * sin(a));
  vec3 p = ring ? out_ + normal * 0.045 : normal * (1.0 + 0.02 * sin(normal.y * 4.0 + uTime + own));
  float tilt = 0.9 + 0.35 * sin(uTime * 0.11 + own) + here.w * 0.35;
  float spin = uTime * 0.12 + own;
  p.yz *= turn(tilt);
  normal.yz *= turn(tilt);
  p.xz *= turn(spin);
  normal.xz *= turn(spin);
  vec3 seen = toCamera(here.xyz + p * size * (1.0 + here.w * 0.1));
  gl_Position = toScreen(seen);
  vNormal = toCamera(normal) + vec3(0.0, 0.0, uView.z);
  vSeen = seen;
  vAround = aGrid.x;
  vLight = 1.0 + here.w * 0.5;
}
`;

const FRAGMENT = /* glsl */ `
in vec3 vNormal;
in vec3 vSeen;
in float vAround;
in float vLight;
const float TAU = 6.28318530718;
void main() {
  vec3 look = normalize(vSeen), normal = normalize(vNormal);
  float facing = abs(dot(normal, look));
  float rim = pow(1.0 - facing, 2.4);
  // The film of colour on thin glass changes with the angle.
  vec3 tint = mix(uA, uB, 0.5 + 0.5 * sin(facing * 6.0 + vAround * TAU));
  float lamp = pow(max(dot(reflect(look, normal), normalize(vec3(-0.5, 0.75, 0.55))), 0.0), 30.0);
  color = ink(mix(tint, uC, lamp), (0.02 + rim * 0.2 + lamp * 0.16) * vLight);
}
`;

/** One strip that covers a grid, row after row. */
function grid(around: number, across: number): Float32Array {
  const points: number[] = [];
  for (let row = 0; row < across; row++) {
    const at = (i: number, r: number) => [i / around, r / across];
    // Doubled ends fold the strip back to the start of the next row.
    points.push(...at(0, row));
    for (let i = 0; i <= around; i++)
      points.push(...at(i, row), ...at(i, row + 1));
    points.push(...at(around, row + 1));
  }
  return Float32Array.from(points);
}

const round = (narrow: boolean): Layer => ({
  vertex: VERTEX,
  fragment: FRAGMENT,
  shape: { name: "aGrid", size: 2, data: narrow ? grid(64, 10) : grid(96, 14) },
  copies: {
    name: "aThing",
    size: 4,
    data: Float32Array.from(
      ROUND.flatMap((each) => [...toPlace(each), each.kind * 10 + each.size]),
    ),
  },
  mode: "strip",
});

export const fps = 60;
export const copyright = `Glass web ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) =>
  createLayers(
    canvas,
    [
      ...webLayers(narrow),
      ...hangingLayers(SOLIDS, { glass: true }),
      round(narrow),
    ],
    { distance: WEB_DISTANCE, sway: 0.07, travel: 1, level: 1 },
  );
