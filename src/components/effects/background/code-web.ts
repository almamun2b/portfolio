import { buildThings, SIZE, type ThingName } from "./code-things";
import { band, createLayers, type Layer } from "./gl-scene";
import type { CreateScene } from "./stage";
import { HANG, THREAD, UNPACK, webLayers } from "./web";

// Code web: the drifting dots and their web, with what a developer works with
// hanging in it, drawn as edges of light around faint faces. Now and then a
// spark runs along a thread, like data on its way.

/** Where each thing hangs, and how large it is. The space repeats every HEIGHT. */
const HEIGHT = 32;
const PLACES: [
  thing: ThingName,
  x: number,
  y: number,
  z: number,
  size: number,
][] = [
  ["braces", 9.6, 4.2, -2, 1.75],
  ["database", -10.4, -4.4, -2.5, 1.35],
  ["cubes", 2.4, -5.8, -4, 1.5],
  ["tag", -6.4, 5.8, -4.5, 1.35],
  ["servers", 11, -4.2, -3, 1.3],
  // Further down the page.
  ["terminal", -9.8, -13.4, -2.5, 1.6],
  ["branch", 9.8, -13.2, -2, 1.5],
  ["tag", 10.4, 13, -3, 1.6],
  ["braces", -10.2, 12.4, -3, 1.4],
  ["cubes", 0.6, 13.4, -6, 1.2],
];

const PLACE = /* glsl */ `
const float SIZE = ${SIZE.toFixed(1)};
const vec4 PLACES[${String(PLACES.length)}] = vec4[](${PLACES.map(
  ([, ...place]) => `vec4(${place.map((n) => n.toFixed(2)).join(", ")})`,
).join(", ")});
${UNPACK}${HANG}
vec3 corner(vec2 packed) {
  return vec3(unpack(packed.x), unpack(packed.y).x) * SIZE * 2.0 - SIZE;
}
int thing(float packed) {
  return int(mod(packed, 4096.0) + 0.5);
}
/** Turns a thing its own way, and hangs it where it belongs. */
struct Hung { vec3 place; mat3 turned; float near; };
Hung hung(int i) {
  vec4 at = PLACES[i];
  float own = fract(at.x * 0.37 + at.y * 0.71) * TAU;
  float room = clamp(uScreen.x / 1.7, 0.3, 1.1);
  Hung here;
  here.place = vec3(at.x * room, hang(at.y, 3.6, ${HEIGHT.toFixed(1)}), at.z);
  here.place.y += 0.35 * sin(uTime * 0.29 + own);
  vec2 off = here.place.xy - hand();
  here.near = exp(-dot(off, off) / 14.0) * uPointer.z;
  // It never turns its back: a sign has to be readable. Toward the pointer it
  // looks at whoever holds it.
  float yaw = 0.48 * sin(uTime * 0.23 + own) * (1.0 - 0.7 * here.near);
  float pitch = 0.3 + 0.16 * sin(uTime * 0.17 + own * 2.0);
  float roll = 0.1 * sin(uTime * 0.13 + own * 3.0);
  mat2 y = turn(yaw), p = turn(pitch), r = turn(roll);
  here.turned =
    mat3(r[0][0], r[0][1], 0.0, r[1][0], r[1][1], 0.0, 0.0, 0.0, 1.0) *
    mat3(1.0, 0.0, 0.0, 0.0, p[0][0], p[0][1], 0.0, p[1][0], p[1][1]) *
    mat3(y[0][0], 0.0, y[0][1], 0.0, 1.0, 0.0, y[1][0], 0.0, y[1][1]);
  here.turned *= at.w * mix(0.62, 1.0, smoothstep(0.4, 1.4, uScreen.x)) * (1.0 + here.near * 0.1);
  return here;
}
`;

const EDGE_VERTEX = /* glsl */ `
in vec2 aAlong;
in vec4 aEdge;
out float vSide;
out float vGlow;
out float vHue;
out float vLight;
${THREAD}
void main() {
  Hung here = hung(thing(aEdge.y));
  vec3 a = toCamera(here.place + here.turned * corner(aEdge.xy));
  vec3 b = toCamera(here.place + here.turned * corner(aEdge.zw));
  float glow = mod(aEdge.w, 4096.0);
  float wide = glow > 1.5 ? 6.5 : 3.0;
  gl_Position = thread(a, b, aAlong.x, aAlong.y, wide);
  vSide = aAlong.y;
  // Lamps blink, each in its own time.
  float blink = glow > 1.5 ? 0.55 + 0.45 * step(0.0, sin(uTime * (1.1 + glow * 0.7) + glow * 2.0 + aEdge.x)) : 0.0;
  vGlow = glow > 1.5 ? blink : 0.0;
  vHue = 0.5 + 0.5 * sin(aAlong.x * 1.4 + a.y * 0.5 + uTime * 0.25);
  // The far edges of a thing are fainter: that is what gives it depth.
  float depth = clamp((mix(a.z, b.z, aAlong.x) - toCamera(here.place).z) / 2.4 + 0.5, 0.0, 1.0);
  vLight = mix(0.2, 0.8, depth) * (0.85 + here.near * 0.5) + (glow > 0.5 ? 0.12 : 0.0);
}
`;
const EDGE_FRAGMENT = /* glsl */ `
in float vSide;
in float vGlow;
in float vHue;
in float vLight;
void main() {
  float line = exp(-vSide * vSide * 5.0);
  float core = smoothstep(0.45, 0.1, abs(vSide));
  vec3 tint = mix(mix(uA, uB, vHue), uC, vGlow);
  tint = mix(tint, vec3(1.0), (core * 0.25 + vGlow * core * 0.5) * uDark);
  color = ink(tint, min(1.0, (line * 0.45 + core * 0.5) * (vLight + vGlow * 0.7)));
}
`;

const FACE_VERTEX = /* glsl */ `
in vec4 aCorner;
in float aOnce;
out vec3 vSlope;
out vec3 vSeen;
out float vLight;
void main() {
  Hung here = hung(thing(aCorner.y));
  vec3 seen = toCamera(here.place + here.turned * corner(aCorner.xy));
  vec2 slope = unpack(aCorner.z) * 2.0 - 1.0;
  vSlope = normalize(here.turned * vec3(slope, aCorner.w * sqrt(max(0.0, 1.0 - dot(slope, slope))) + aOnce));
  vSeen = seen;
  vLight = 1.0 + here.near * 0.6;
  gl_Position = toScreen(seen);
}
`;
const FACE_FRAGMENT = /* glsl */ `
in vec3 vSlope;
in vec3 vSeen;
in float vLight;
void main() {
  float facing = abs(dot(normalize(vSlope), normalize(vSeen)));
  float rim = pow(1.0 - facing, 3.0);
  float lamp = pow(abs(dot(normalize(vSlope), normalize(vec3(-0.4, 0.8, 0.45)))), 6.0);
  color = ink(mix(uB, uA, lamp), (0.035 + rim * 0.12 + lamp * 0.09) * vLight);
}
`;

function thingLayers(): Layer[] {
  const { edges, faces } = buildThings(PLACES.map(([thing]) => thing));
  return [
    {
      vertex: PLACE + FACE_VERTEX,
      fragment: FACE_FRAGMENT,
      shape: { name: "aCorner", size: 4, data: Float32Array.from(faces) },
      copies: { name: "aOnce", size: 1, data: new Float32Array([0]) },
      mode: "triangles",
    },
    {
      vertex: PLACE + EDGE_VERTEX,
      fragment: EDGE_FRAGMENT,
      shape: { name: "aAlong", size: 2, data: band(1) },
      copies: { name: "aEdge", size: 4, data: Float32Array.from(edges) },
      mode: "strip",
    },
  ];
}

export const fps = 60;

export const createScene: CreateScene = (canvas, { narrow }) =>
  createLayers(
    canvas,
    [...webLayers(narrow, { pulses: true }), ...thingLayers()],
    { distance: 14, sway: 0.07 },
  );
