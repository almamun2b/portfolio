import { band, seeds, type Layer } from "./gl-scene";

// Dots that drift in space, and the web between those that are close: the
// ground of "Glass web" and "Code web", which each hang their own things in it.
// The web goes on far behind the page, and gets smaller and fainter there: that
// is what makes it look endless, and it is why nothing in it needs to be large.
//
// Nothing here runs per frame outside the graphics card. A dot never goes far
// from its home, so the pairs that can ever meet are found once, below; the
// shader works out how close they are at a moment and lights the thread.

/** Where the camera of both webs stands. */
export const WEB_DISTANCE = 14;
/** The space the dots live in. It repeats downwards, so scrolling never ends it. */
const HEIGHT = 72;
const DEPTH = { near: 4, far: -36 };
/** Two dots farther apart than this share no thread. */
const REACH = 14;
/** How far a dot goes from its home, at most, in every direction. */
const DRIFT = 1.1;
/** How far the web moves up when the page is scrolled by one screen. */
export const RISE = 4;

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
/** The second number itself. Not with mod() and + 0.5: numbers this large have
    no halves, and a graphics card may then round it to its neighbour. */
int second(float both) {
  return int(both) & 4095;
}
`;

export const HANG = /* glsl */ `
/** Carries a place up with the page and brings it back in below. */
float hang(float y, float height) {
  return mod(y + uScroll * ${RISE.toFixed(1)} + height * 0.5, height) - height * 0.5;
}
`;

const space = (width: number) => /* glsl */ `
const float HEIGHT = ${HEIGHT.toFixed(1)};
${UNPACK}${HANG}
vec3 home(vec2 packed) {
  vec2 xy = unpack(packed.x), z = unpack(packed.y);
  return vec3(
    (xy.x - 0.5) * ${width.toFixed(1)} * max(1.0, uScreen.x / 1.7),
    (xy.y - 0.5) * HEIGHT,
    mix(${DEPTH.far.toFixed(1)}, ${DEPTH.near.toFixed(1)}, z.x)
  );
}
/** Every dot wanders around its home in its own time. */
vec3 drift(vec3 p) {
  vec3 own = fract(sin(p.yzx * vec3(12.99, 78.23, 37.72) + p.zxy) * 437.58);
  return ${DRIFT.toFixed(1)} * sin(uTime * (0.1 + 0.14 * own) + own.zxy * TAU);
}
/** Fainter far away, but never gone. */
float fade(float z) {
  return mix(0.3, 1.0, smoothstep(-52.0, -12.0, z));
}
/** The dots lean a little toward the pointer. */
vec3 lean(vec3 seen, float near) {
  seen.xy += (handAt(seen.z) - seen.xy) * near * 0.14;
  return seen;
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
  p.y = hang(p.y, HEIGHT);
  vec3 seen = toCamera(p);
  float near = nearHand(seen, 3.0);
  seen = lean(seen, near);
  // Never less than a pixel and a half across, or it would flicker.
  float size = max(mix(0.045, 0.085, aHome.w), 1.5 * -seen.z / (uScreen.y * uScreen.w));
  gl_Position = toScreen(seen + vec3(aCorner * size * 1.5, 0.0));
  vAt = aCorner * 1.5;
  vHue = aHome.w;
  vLight = 0.5 * fade(seen.z) * (0.82 + 0.18 * sin(uTime * (0.4 + aHome.w) + aHome.z * 40.0)) + near * 0.12;
}
`,
  fragment: /* glsl */ `
in vec2 vAt;
in float vHue;
in float vLight;
void main() {
  color = ink(mix(uA, uB, vHue), smoothstep(1.25, 0.7, length(vAt)) * vLight);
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
out float vLight;
out float vHue;
${THREAD}
void main() {
  vec3 a = home(aPair.xy), b = home(aPair.zw);
  // The space repeats, so the other end may be nearer over the edge.
  b.y -= HEIGHT * floor((b.y - a.y) / HEIGHT + 0.5);
  a += drift(home(aPair.xy));
  b += drift(home(aPair.zw));
  float up = hang(a.y, HEIGHT) - a.y;
  a.y += up;
  b.y += up;
  float close = 1.0 - smoothstep(${(REACH * 0.7).toFixed(1)}, ${REACH.toFixed(1)}, distance(a, b));
  a = toCamera(a);
  b = toCamera(b);
  float nearA = nearHand(a, 3.0), nearB = nearHand(b, 3.0);
  a = lean(a, nearA);
  b = lean(b, nearB);
  gl_Position = close > 0.0 ? thread(a, b, aAlong.x, aAlong.y, 1.7) : vec4(0.0, 0.0, 2.0, 1.0);
  vSide = aAlong.y;
  vHue = fract(sin(dot(aPair.xy, vec2(0.0129, 0.0782))) * 437.58);
  vLight = close * (0.105 * fade(mix(a.z, b.z, aAlong.x)) + 0.12 * mix(nearA, nearB, aAlong.x));
}
`,
  fragment: /* glsl */ `
in float vSide;
in float vLight;
in float vHue;
void main() {
  color = ink(mix(uA, uB, vHue), smoothstep(1.0, 0.2, abs(vSide)) * vLight);
}
`,
};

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
  const most = REACH + DRIFT;
  const pairs: number[] = [];
  homes.forEach((a, i) => {
    for (let j = i + 1; j < homes.length; j++) {
      const b = homes[j];
      if (!b || Math.abs(a.x - b.x) > most) continue;
      const down = Math.abs(a.y - b.y);
      const apart = Math.hypot(
        a.x - b.x,
        Math.min(down, HEIGHT - down),
        a.z - b.z,
      );
      if (apart < most) pairs.push(...a.packed, ...b.packed);
    }
  });
  return Float32Array.from(pairs);
}

/** The dots and their web, to be drawn before what hangs in it. */
export function webLayers(narrow: boolean): Layer[] {
  const width = narrow ? 46 : 112;
  const homes = createHomes(narrow ? 125 : 290, width);
  return [
    {
      vertex: space(width) + LINK.vertex,
      fragment: LINK.fragment,
      shape: { name: "aAlong", size: 2, data: band(1) },
      copies: { name: "aPair", size: 4, data: findPairs(homes) },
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
      copies: {
        name: "aHome",
        size: 4,
        data: Float32Array.from(
          homes.flatMap(({ packed, own }) => [...packed, ...own]),
        ),
      },
      mode: "strip",
    },
  ];
}
