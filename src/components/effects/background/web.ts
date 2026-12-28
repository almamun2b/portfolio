import { band, seeds, type Layer } from "./gl-scene";

// Dots that drift in space, and the web between those that are close: the
// ground of "Glass web" and "Code web", which each hang their own things in it.
//
// Nothing here runs per frame outside the graphics card. A dot never goes far
// from its home, so the pairs that can ever meet are found once, below; the
// shader works out how close they are at a moment and lights the thread.

/** The space the dots live in. It repeats downwards, so scrolling never ends it. */
const HEIGHT = 40;
const DEPTH = { near: 3, far: -10 };
/** Two homes farther apart than this never share a thread. */
const REACH = 5.2;

/** Two whole numbers below 4096 travel as one: a copy has four numbers only. */
const STEPS = 4095;
export const pack = (first: number, second: number) => first * 4096 + second;
/** A place between `from` and `to` as a whole number below 4096. */
export const toStep = (value: number, from: number, to: number) =>
  Math.round(Math.min(1, Math.max(0, (value - from) / (to - from))) * STEPS);

export const UNPACK = /* glsl */ `
vec2 unpack(float both) {
  float first = floor(both / 4096.0);
  return vec2(first, both - first * 4096.0) / 4095.0;
}
`;

/** What the page's scroll and the width of the screen do to a place. */
export const HANG = /* glsl */ `
/** Carries a place up with the page and brings it back in below. */
float hang(float y, float speed, float height) {
  return mod(y + uScroll * speed + height * 0.5, height) - height * 0.5;
}
/** Where the pointer is, at the depth of the middle. */
vec2 hand() {
  return uPointer.xy * vec2(uScreen.x, 1.0) * uView.z / uScreen.y;
}
`;

const space = (width: number) => /* glsl */ `
const float HEIGHT = ${HEIGHT.toFixed(1)};
${UNPACK}${HANG}
vec3 home(vec2 packed) {
  vec2 xy = unpack(packed.x), z = unpack(packed.y);
  return vec3(
    (xy.x - 0.5) * ${width.toFixed(1)},
    (xy.y - 0.5) * HEIGHT,
    mix(${DEPTH.far.toFixed(1)}, ${DEPTH.near.toFixed(1)}, z.x)
  );
}
/** Every dot wanders around its home in its own time. */
vec3 drift(vec3 p) {
  vec3 own = fract(sin(p.yzx * vec3(12.99, 78.23, 37.72) + p.zxy) * 437.58);
  return 0.55 * sin(uTime * (0.16 + 0.22 * own) + own.zxy * TAU);
}
float fade(float z) {
  return smoothstep(-uView.z - 11.0, -uView.z + 2.0, z);
}
`;

const DOT = {
  vertex: /* glsl */ `
in vec2 aCorner;
in vec4 aHome;
out vec2 vAt;
out float vHue;
out float vLight;
void main() {
  vec3 p = home(aHome.xy) + drift(home(aHome.xy));
  p.y = hang(p.y, 2.6, HEIGHT);
  float near = exp(-dot(p.xy - hand(), p.xy - hand()) / 9.0) * uPointer.z;
  // The dots lean toward the pointer, and light up.
  p.xy += (hand() - p.xy) * near * 0.16;
  vec3 seen = toCamera(p);
  float beat = 0.75 + 0.25 * sin(uTime * (0.5 + aHome.w) + aHome.z * 40.0);
  // One in nine is a knot of the web: larger, with a halo.
  float knot = step(0.89, aHome.z);
  float size = mix(0.06 + 0.06 * aHome.w, 0.19, knot) * (1.0 + near * 0.7);
  // Never less than a pixel and a half, or it would flicker.
  size = max(size, 1.6 * -seen.z / (uScreen.y * uScreen.w));
  gl_Position = toScreen(seen + vec3(aCorner * size * 4.0, 0.0));
  vAt = aCorner * 4.0;
  vHue = aHome.w;
  vLight = fade(seen.z) * beat * mix(0.7, 1.0, knot) + near * 0.25;
}
`,
  fragment: /* glsl */ `
in vec2 vAt;
in float vHue;
in float vLight;
void main() {
  float away = length(vAt);
  float core = smoothstep(1.0, 0.55, away);
  float halo = exp(-away * away * 0.55) * 0.3;
  vec3 tint = mix(mix(uA, uB, vHue), uC, vHue * vHue);
  tint = mix(tint, vec3(1.0), core * 0.45 * uDark);
  color = ink(tint, (core * 0.85 + halo) * vLight);
}
`,
};

/** The width of a thread in pixels, and how it runs between two places. */
export const THREAD = /* glsl */ `
/** A line of the same width at any depth, between two places the camera sees. */
vec4 thread(vec3 a, vec3 b, float along, float side, float pixels) {
  vec4 from = toScreen(a), to = toScreen(b);
  vec2 way = (to.xy / to.w - from.xy / from.w) * uScreen.zw;
  vec2 across = vec2(-way.y, way.x) / max(length(way), 0.001);
  vec4 at = mix(from, to, along);
  at.xy += across * side * pixels / uScreen.zw * at.w;
  return at;
}
`;

const LINK = {
  vertex: /* glsl */ `
in vec2 aAlong;
in vec4 aPair;
out float vSide;
out float vAlong;
out float vLight;
out float vHue;
out float vPulse;
${THREAD}
void main() {
  vec3 a = home(aPair.xy), b = home(aPair.zw);
  // The space repeats, so the other end may be nearer over the edge.
  b.y -= HEIGHT * floor((b.y - a.y) / HEIGHT + 0.5);
  float own = fract(sin(dot(aPair.xy, vec2(0.0129, 0.0782))) * 437.58);
  a += drift(home(aPair.xy));
  b += drift(home(aPair.zw));
  float up = hang(a.y, 2.6, HEIGHT) - a.y;
  a.y += up;
  b.y += up;
  vec2 to = hand() - (a.xy + b.xy) * 0.5;
  float near = exp(-dot(to, to) / 12.0) * uPointer.z;
  // Around the pointer the dots reach farther, so the web grows dense there.
  float reach = mix(3.9, ${REACH.toFixed(1)}, near);
  float close = 1.0 - smoothstep(reach * 0.45, reach, distance(a, b));
  a.xy += (hand() - a.xy) * exp(-dot(a.xy - hand(), a.xy - hand()) / 9.0) * uPointer.z * 0.16;
  b.xy += (hand() - b.xy) * exp(-dot(b.xy - hand(), b.xy - hand()) / 9.0) * uPointer.z * 0.16;
  a = toCamera(a);
  b = toCamera(b);
  gl_Position = close > 0.0 ? thread(a, b, aAlong.x, aAlong.y, 2.4) : vec4(0.0, 0.0, 2.0, 1.0);
  vSide = aAlong.y;
  vAlong = aAlong.x;
  vHue = own;
  vLight = close * fade(mix(a.z, b.z, aAlong.x)) * (0.55 + near * 0.9);
  // One thread in four carries something, now and then.
  vPulse = own > 0.75 ? fract(uTime * (0.1 + own * 0.12) + own * 57.0) * 2.4 - 0.2 : -9.0;
}
`,
  fragment: (pulses: boolean) => /* glsl */ `
in float vSide;
in float vAlong;
in float vLight;
in float vHue;
in float vPulse;
void main() {
  float line = smoothstep(1.0, 0.25, abs(vSide));
  vec3 tint = mix(uA, uB, vHue);
  float light = line * vLight * 0.62;
  ${
    pulses
      ? /* glsl */ `
  float behind = vPulse - vAlong;
  float spark = behind > 0.0 ? exp(-behind * 9.0) : exp(-behind * behind * 900.0);
  tint = mix(tint, mix(uC, vec3(1.0), 0.6 * uDark), spark);
  light += line * vLight * spark * 1.6;`
      : ""
  }
  color = ink(tint, min(light, 1.0));
}
`,
};

/** Threads from the pointer to the dots around it. */
const TOUCH = /* glsl */ `
in vec2 aAlong;
in vec4 aHome;
out float vSide;
out float vAlong;
out float vLight;
out float vHue;
out float vPulse;
${THREAD}
void main() {
  vec3 p = home(aHome.xy) + drift(home(aHome.xy));
  p.y = hang(p.y, 2.6, HEIGHT);
  float near = exp(-dot(p.xy - hand(), p.xy - hand()) / 9.0) * uPointer.z;
  p.xy += (hand() - p.xy) * near * 0.16;
  vec3 a = toCamera(vec3(hand(), 0.0)), b = toCamera(p);
  float close = 1.0 - smoothstep(1.5, 4.6, distance(p, vec3(hand(), 0.0)));
  gl_Position = close * uPointer.z > 0.01
    ? thread(a, b, aAlong.x, aAlong.y, 2.4) : vec4(0.0, 0.0, 2.0, 1.0);
  vSide = aAlong.y;
  vAlong = aAlong.x;
  vHue = aHome.w;
  vLight = close * uPointer.z * 0.9;
  vPulse = -9.0;
}
`;

interface Home {
  x: number;
  y: number;
  z: number;
  /** The place for the shader, packed into two numbers. */
  packed: [number, number];
  /** Two random numbers of its own. */
  own: [number, number];
}

function createHomes(count: number, width: number): Home[] {
  const random = seeds(count, 5);
  return Array.from({ length: count }, (_, i) => {
    const [x = 0, y = 0, z = 0, first = 0, second = 0] = random.subarray(i * 5);
    const step = (value: number) => Math.round(value * STEPS);
    return {
      x: (x - 0.5) * width,
      y: (y - 0.5) * HEIGHT,
      z: DEPTH.far + z * (DEPTH.near - DEPTH.far),
      packed: [pack(step(x), step(y)), pack(step(z), 0)],
      own: [first, second],
    };
  });
}

/** Every two dots that can come within reach of each other. */
function findPairs(homes: readonly Home[]): Float32Array {
  const pairs: number[] = [];
  homes.forEach((a, i) => {
    for (let j = i + 1; j < homes.length; j++) {
      const b = homes[j];
      if (!b || Math.abs(a.x - b.x) > REACH) continue;
      const down = Math.abs(a.y - b.y);
      const apart = Math.hypot(
        a.x - b.x,
        Math.min(down, HEIGHT - down),
        a.z - b.z,
      );
      if (apart < REACH) pairs.push(...a.packed, ...b.packed);
    }
  });
  return Float32Array.from(pairs);
}

/** The dots and their web, to be drawn before what hangs in it. */
export function webLayers(narrow: boolean, { pulses = false } = {}): Layer[] {
  const width = narrow ? 18 : 48;
  const homes = createHomes(narrow ? 200 : 540, width);
  const dots = Float32Array.from(
    homes.flatMap(({ packed, own }) => [...packed, ...own]),
  );
  const line = { name: "aAlong", size: 2, data: band(1) };
  const fragment = LINK.fragment(pulses);
  return [
    {
      vertex: space(width) + LINK.vertex,
      fragment,
      shape: line,
      copies: { name: "aPair", size: 4, data: findPairs(homes) },
      mode: "strip",
    },
    {
      vertex: space(width) + TOUCH,
      fragment,
      shape: line,
      copies: { name: "aHome", size: 4, data: dots },
      mode: "strip",
    },
    {
      vertex: space(width) + DOT.vertex,
      fragment: DOT.fragment,
      shape: {
        name: "aCorner",
        size: 2,
        data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      },
      copies: { name: "aHome", size: 4, data: dots },
      mode: "strip",
    },
  ];
}
