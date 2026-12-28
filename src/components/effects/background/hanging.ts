import { band, type Layer } from "./gl-scene";
import { buildThings, SIZE, type ThingName } from "./things";
import { HANG, THREAD, UNPACK, WEB_DISTANCE } from "./web";

// Hangs things in the web of "Glass web" and "Code web". They are drawn as thin
// lines, small and at different depths, so that they belong to the web and stay
// behind the page.

/** The space things hang in. It repeats downwards every so far. */
const HEIGHT = 56;

/** Where something hangs. */
export interface Spot {
  /** From the middle, in halves of a wide screen: 1 is its edge at any depth. */
  x: number;
  y: number;
  /** 0 is the middle; the web goes on to about -36. */
  z: number;
  size: number;
}
export interface Hanging extends Spot {
  thing: ThingName;
}

/** The place in space: x, y, z. The farther away, the more fits in the screen. */
export const toPlace = ({ x, y, z }: Spot): [number, number, number] => [
  (x * 1.7 * (WEB_DISTANCE - z)) / 1.75,
  y,
  z,
];

/** Moves a place with the page and the screen, and says how near the pointer is. */
export const SPOT = /* glsl */ `
/** x, y, z, and how near the pointer is (0 to 1). */
vec4 spot(vec3 at, float own) {
  // A narrow screen has the same things, closer together.
  at.x *= clamp(uScreen.x / 1.7, 0.3, 1.4);
  at.y = hang(at.y, ${HEIGHT.toFixed(1)}) + 0.4 * sin(uTime * 0.27 + own);
  return vec4(at, nearHand(toCamera(at), 2.4));
}
/** And they are a little smaller there. */
float fit(float size) {
  return size * mix(0.7, 1.0, smoothstep(0.4, 1.4, uScreen.x));
}
`;

/** Signs have to be readable, so they never turn their back. Solids may. */
const isSign = (thing: ThingName) =>
  ["tag", "braces", "parens", "hash"].includes(thing);

const place = (things: readonly Hanging[]) => /* glsl */ `
const float SIZE = ${SIZE.toFixed(1)};
// Place and size; a size below 0 is a solid's.
const vec4 PLACES[${String(things.length)}] = vec4[](${things
  .map((each) =>
    [...toPlace(each), isSign(each.thing) ? each.size : -each.size]
      .map((n) => n.toFixed(2))
      .join(", "),
  )
  .map((numbers) => `vec4(${numbers})`)
  .join(", ")});
${UNPACK}${HANG}${SPOT}
vec3 corner(vec2 packed) {
  return vec3(unpack(packed.x), unpack(packed.y).x) * SIZE * 2.0 - SIZE;
}
struct Hung { vec3 place; mat3 turned; float near; };
Hung hung(int i) {
  vec4 at = PLACES[i];
  float own = fract(at.x * 0.37 + at.y * 0.71) * TAU;
  vec4 here = spot(at.xyz, own);
  bool solid = at.w < 0.0;
  float yaw = solid ? uTime * 0.13 + own : 0.42 * sin(uTime * 0.21 + own);
  float pitch = solid ? uTime * 0.08 + own * 2.0 : 0.22 * sin(uTime * 0.17 + own * 2.0);
  float roll = 0.12 * sin(uTime * 0.13 + own * 3.0);
  // It leans toward the pointer when that comes close.
  vec3 seen = toCamera(here.xyz);
  vec2 to = clamp((handAt(seen.z) - seen.xy) / 3.0, -1.0, 1.0);
  yaw -= to.x * here.w * 0.5;
  pitch += to.y * here.w * 0.5;
  mat2 y = turn(yaw), p = turn(pitch), r = turn(roll);
  mat3 turned =
    mat3(r[0][0], r[0][1], 0.0, r[1][0], r[1][1], 0.0, 0.0, 0.0, 1.0) *
    mat3(1.0, 0.0, 0.0, 0.0, p[0][0], p[0][1], 0.0, p[1][0], p[1][1]) *
    mat3(y[0][0], 0.0, y[0][1], 0.0, 1.0, 0.0, y[1][0], 0.0, y[1][1]);
  return Hung(here.xyz, turned * fit(abs(at.w)) * (1.0 + here.w * 0.15), here.w);
}
`;

const EDGE_VERTEX = /* glsl */ `
in vec2 aAlong;
in vec4 aEdge;
out float vSide;
out float vHue;
out float vLight;
${THREAD}
void main() {
  Hung here = hung(second(aEdge.y));
  vec3 a = toCamera(here.place + here.turned * corner(aEdge.xy));
  vec3 b = toCamera(here.place + here.turned * corner(aEdge.zw));
  float sign_ = float(second(aEdge.w));
  gl_Position = thread(a, b, aAlong.x, aAlong.y, mix(1.7, 2.3, sign_));
  vSide = aAlong.y;
  vHue = 0.5 + 0.5 * sin(a.y * 0.5 + uTime * 0.2);
  // The far edges of a thing are fainter: that is what gives it depth.
  float depth = clamp((mix(a.z, b.z, aAlong.x) - toCamera(here.place).z) / 3.0 + 0.5, 0.0, 1.0);
  vLight = mix(mix(0.1, 0.25, depth), 0.36, sign_) * (1.0 + here.near * 0.5);
}
`;
const EDGE_FRAGMENT = /* glsl */ `
in float vSide;
in float vHue;
in float vLight;
void main() {
  color = ink(mix(uA, uB, vHue), smoothstep(1.0, 0.25, abs(vSide)) * vLight);
}
`;

const FACE_VERTEX = /* glsl */ `
in vec4 aCorner;
in float aOnce;
out vec3 vSlope;
out vec3 vSeen;
out float vLight;
void main() {
  Hung here = hung(second(aCorner.y));
  vec3 seen = toCamera(here.place + here.turned * corner(aCorner.xy));
  vec2 slope = unpack(aCorner.z) * 2.0 - 1.0;
  vSlope = normalize(here.turned * vec3(slope, aCorner.w * sqrt(max(0.0, 1.0 - dot(slope, slope))) + aOnce));
  vSeen = seen;
  vLight = 1.0 + here.near * 0.5;
  gl_Position = toScreen(seen);
}
`;
const FACE_FRAGMENT = /* glsl */ `
in vec3 vSlope;
in vec3 vSeen;
in float vLight;
void main() {
  float facing = abs(dot(normalize(vSlope), normalize(vSeen)));
  float rim = pow(1.0 - facing, 2.5);
  float lamp = pow(abs(dot(normalize(vSlope), normalize(vec3(-0.4, 0.8, 0.45)))), 8.0);
  color = ink(mix(uB, uA, lamp), (0.015 + rim * 0.05 + lamp * 0.05) * vLight);
}
`;

/** The layers that draw them. `glass` gives the solids faces that catch light. */
export function hangingLayers(
  things: readonly Hanging[],
  { glass }: { glass: boolean },
): Layer[] {
  const { edges, faces } = buildThings(things.map(({ thing }) => thing));
  const head = place(things);
  const lines: Layer = {
    vertex: head + EDGE_VERTEX,
    fragment: EDGE_FRAGMENT,
    shape: { name: "aAlong", size: 2, data: band(1) },
    copies: { name: "aEdge", size: 4, data: Float32Array.from(edges) },
    mode: "strip",
  };
  if (!glass) return [lines];
  return [
    {
      vertex: head + FACE_VERTEX,
      fragment: FACE_FRAGMENT,
      shape: { name: "aCorner", size: 4, data: Float32Array.from(faces) },
      copies: { name: "aOnce", size: 1, data: new Float32Array([0]) },
      mode: "triangles",
    },
    lines,
  ];
}
