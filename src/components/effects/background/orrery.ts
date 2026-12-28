// © Md Abdul Mamun

import { band, createLayers, type Layer } from "./gl-scene";
import type { CreateScene } from "./stage";
import { chartLayers } from "./star-chart";

// Orrery: an instrument of nested rings, engraved like a clock maker's, each
// turning on its own axis. Small bodies travel along them and leave a glow on
// the engraving behind them. Beside it, far behind, turns the chart of the sky
// it was made for (star-chart.ts).

/** Where a point of a ring is. Shared, so that a body stays on its ring. */
const RING = /* glsl */ `
// aRing: radius, speed, tilt, number of the ring
vec3 onRing(vec4 ring, float angle, float outward) {
  float r = ring.x + outward;
  vec3 p = vec3(cos(angle) * r, sin(angle) * r, 0.0);
  float n = ring.w;
  p.yz *= turn(ring.z + 0.26 * sin(uTime * 0.09 + n * 1.9));
  p.xz *= turn(0.55 * sin(n * 2.4 + uTime * 0.06));
  // The whole instrument leans, and turns as the page is read.
  p.xy *= turn(-0.36);
  p.yz *= turn(-0.25 + uScroll * 0.16);
  p.xz *= turn(uScroll * 0.1);
  // To the right on a wide screen, low in the middle on a narrow one.
  float wide = smoothstep(0.8, 1.5, uScreen.x);
  return p * mix(0.74, 1.0, wide) + mix(vec3(3.0, -7.0, 0.0), vec3(11.5, -1.0, 0.0), wide);
}
float bodyAngle(vec4 ring, float which) {
  return ring.w * 2.1 + which * 2.6 + uTime * ring.y;
}
`;

const RING_VERTEX = /* glsl */ `
in vec2 aAlong;
in vec4 aRing;
out float vAngle;
out float vAcross;
out float vDepth;
flat out vec4 vRing;
flat out vec2 vBodies;
${RING}
void main() {
  float angle = aAlong.x * TAU;
  float wide = 0.34 + 0.05 * aRing.x * 0.4;
  vec3 seen = toCamera(onRing(aRing, angle, aAlong.y * wide));
  gl_Position = toScreen(seen);
  vAngle = angle;
  vAcross = aAlong.y;
  vRing = aRing;
  vBodies = vec2(bodyAngle(aRing, 0.0), bodyAngle(aRing, 1.0));
  vDepth = smoothstep(uView.z + 15.0, uView.z - 13.0, -seen.z);
}
`;

const RING_FRAGMENT = /* glsl */ `
in float vAngle;
in float vAcross;
in float vDepth;
flat in vec4 vRing;
flat in vec2 vBodies;
const float TAU = 6.28318530718;

/** A line where \`at\` is 0, as thin as the screen can show it. */
float line(float at, float wide) {
  float pixel = fwidth(at);
  return (1.0 - smoothstep(wide, wide + pixel * 1.4, abs(at))) * min(1.0, wide * 3.0 / pixel + 0.35);
}
/** Marks at every step around the ring. */
float marks(float count, float wide) {
  float at = vAngle / TAU * count;
  float pixel = fwidth(at);
  float off = abs(fract(at + 0.5) - 0.5);
  // Marks closer than the screen's pixels become an even tone.
  float sharp = 1.0 - smoothstep(wide, wide + pixel * 1.3, off);
  return mix(sharp, wide * 2.0, smoothstep(0.25, 0.6, pixel));
}
float behind(float body) {
  float gone = mod(sign(vRing.y) * (body - vAngle), TAU);
  return exp(-gone * 2.6);
}

void main() {
  float kind = mod(vRing.w, 3.0);
  float a = 0.0;
  if (kind < 0.5) {
    // A graduated scale: a rule, small marks, and longer ones at every tenth.
    a += line(vAcross + 0.86, 0.03);
    a += line(vAcross - 0.92, 0.015) * 0.6;
    a += marks(180.0, 0.1) * step(-0.86, vAcross) * step(vAcross, -0.3) * 0.65;
    a += marks(18.0, 0.018) * step(-0.86, vAcross) * step(vAcross, 0.55);
  } else if (kind < 1.5) {
    // Two rules with a chain of dashes between them.
    a += line(vAcross + 0.6, 0.02) * 0.7;
    a += line(vAcross - 0.6, 0.02) * 0.7;
    a += marks(48.0, 0.26) * line(vAcross, 0.09);
  } else {
    a += line(vAcross, 0.045);
    a += marks(72.0, 0.035) * step(abs(vAcross), 0.34) * 0.8;
  }
  float glow = behind(vBodies.x) + behind(vBodies.y) * step(1.5, vRing.w);
  float sheen = 0.5 + 0.5 * sin(vAngle * 2.0 + vRing.w * 1.7);
  vec3 rgb = mix(mix(uA, uB, sheen), uC, 0.25 + 0.2 * kind);
  rgb = mix(rgb, vec3(uDark), uDark * min(glow, 1.0) * 0.2);
  float alpha = a * (0.08 + 0.34 * vDepth + 0.5 * glow) + glow * 0.09 * (1.0 - vAcross * vAcross);
  color = ink(rgb, min(alpha, 1.0));
}
`;

const BODY_VERTEX = /* glsl */ `
in vec2 aCorner;
in vec4 aRing; // the ring's; the sun and second bodies are told apart by sign
out vec2 vAt;
out float vDepth;
flat out float vKind;
${RING}
void main() {
  bool sun = aRing.x < 0.0;
  float which = step(100.0, aRing.w);
  vec4 ring = vec4(aRing.xyz, aRing.w - which * 100.0);
  vec3 middle = sun ? onRing(vec4(0.0), 0.0, 0.0) : onRing(ring, bodyAngle(ring, which), 0.0);
  vec3 seen = toCamera(middle);
  vDepth = smoothstep(uView.z + 15.0, uView.z - 13.0, -seen.z);
  float size = sun ? 5.2 : (which > 0.5 ? 0.62 : 1.0 + 0.16 * mod(ring.w * 2.0, 3.0));
  seen.xy += aCorner * size;
  gl_Position = toScreen(seen);
  vAt = aCorner;
  vKind = sun ? 1.0 : 0.0;
}
`;

const BODY_FRAGMENT = /* glsl */ `
in vec2 vAt;
in float vDepth;
flat in float vKind;
void main() {
  float r = length(vAt);
  if (r > 1.0) discard;
  // The body is the middle part; the rest is its glow.
  float core = mix(0.42, 0.24, vKind);
  float edge = fwidth(r);
  float solid = 1.0 - smoothstep(core - edge, core + edge, r);
  vec3 normal = vec3(vAt / core, sqrt(max(0.0, 1.0 - r * r / (core * core))));
  float day = max(0.0, dot(normal, normalize(vec3(-0.5, 0.6, 0.62))));
  float rim = pow(1.0 - normal.z, 2.0);
  float halo = pow(1.0 - r, 3.0);
  vec3 rgb = mix(uA, uB, 0.5 + vAt.x * 0.5);
  vec3 lit = mix(rgb, vec3(uDark), uDark * (day * day * 0.25));
  float body = solid * mix(0.22 + 0.78 * day + 0.3 * rim, 0.55 + 0.45 * day, vKind);
  // The body hides the ring it sits on; its glow only adds light.
  vec4 ball = vec4(lit * min(body, 1.0) * mix(0.55, 1.0, vDepth), 1.0);
  if (uDark < 0.5) ball = vec4(mix(vec3(0.97), lit, mix(0.35, 0.95, min(body, 1.0))), 1.0);
  // As quiet as the rest: darker on a dark page, paler on a light one.
  ball.rgb = mix(vec3(0.97) * (1.0 - uDark), ball.rgb, uCalm * 1.1);
  color = mix(ink(uC, halo * 0.42), ball, solid);
}
`;

/** Radius, speed, tilt, number. Neighbours turn against each other. */
const RINGS = [
  [3.2, 0.36, 0.9],
  [4.6, -0.24, 0.35],
  [6.3, 0.18, 1.05],
  [8.2, -0.13, 0.6],
  [10.5, 0.095, 0.95],
  [13.3, -0.07, 0.45],
  [16.8, 0.05, 0.8],
  [21, -0.035, 0.62],
].map(([radius = 0, speed = 0, tilt = 0], number) => [
  radius,
  speed,
  tilt,
  number,
]);

/** The sun, a body on every ring, and a second one on the outer rings. */
const BODIES = [
  [-1, 0, 0, 0],
  ...RINGS,
  ...RINGS.slice(2).map(([r = 0, speed = 0, tilt = 0, number = 0]) => [
    r,
    speed,
    tilt,
    number + 100,
  ]),
];

const instrument = (steps: number): Layer[] => [
  {
    vertex: RING_VERTEX,
    fragment: RING_FRAGMENT,
    shape: { name: "aAlong", size: 2, data: band(steps) },
    copies: { name: "aRing", size: 4, data: new Float32Array(RINGS.flat()) },
    mode: "strip",
  },
  {
    vertex: BODY_VERTEX,
    fragment: BODY_FRAGMENT,
    shape: {
      name: "aCorner",
      size: 2,
      data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    },
    copies: { name: "aRing", size: 4, data: new Float32Array(BODIES.flat()) },
    mode: "strip",
  },
];

export const fps = 60;
export const copyright = `Orrery ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) =>
  createLayers(
    canvas,
    [...chartLayers(narrow), ...instrument(narrow ? 128 : 220)],
    {
      distance: 34,
      sway: 0.14,
      travel: 0.7,
      level: 0.32,
    },
  );
