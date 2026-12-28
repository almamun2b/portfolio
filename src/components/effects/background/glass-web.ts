import { createLayers, type Layer } from "./gl-scene";
import type { CreateScene } from "./stage";
import { HANG, webLayers } from "./web";

// Glass web: the drifting dots and their web, with things of thin glass hanging
// in it. Each is a surface worked out on the graphics card from two numbers,
// lit the way glass is: clear where you look through it, bright at the rim.

/** What each thing is, and where it hangs. The space repeats every HEIGHT. */
const HEIGHT = 30;
const KNOT = 0;
const RIBBON = 1;
const STRAND = 2;
const OTHER_STRAND = 3;
const RUNGS = 4;
const DROP = 5;
const BUBBLE = 6;
const THINGS: [x: number, y: number, z: number, kind: number, size: number][] =
  [
    [9.4, 4.4, -2.5, KNOT, 2.3],
    [-10.6, -4.6, -1.5, RIBBON, 2.2],
    [2.6, -6.2, -4, STRAND, 3.4],
    [2.6, -6.2, -4, OTHER_STRAND, 3.4],
    [2.6, -6.2, -4, RUNGS, 3.4],
    [-5.4, 5.6, -5, DROP, 1.9],
    [11.6, -4.4, -3, BUBBLE, 1.1],
    [9.9, -5.8, -4, BUBBLE, 0.6],
    [-12, 2.4, -4, BUBBLE, 0.8],
    // Further down the page.
    [-9.4, -13, -2.5, STRAND, 3.2],
    [-9.4, -13, -2.5, OTHER_STRAND, 3.2],
    [-9.4, -13, -2.5, RUNGS, 3.2],
    [9.8, -12.4, -2, DROP, 2.2],
    [-9.2, 11.6, -2.5, KNOT, 2],
    [10.4, 13, -3, RIBBON, 2.1],
    [1, 12.4, -5, BUBBLE, 1.3],
  ];

const VERTEX = /* glsl */ `
in vec2 aGrid; // around and across the surface, from 0 to 1
in vec4 aThing; // place, and kind * 10 + size
out vec3 vNormal;
out vec3 vSeen;
out vec2 vGrid;
out float vKind;
out float vLight;
${HANG}

vec3 knot(float u) {
  float a = u * TAU;
  return vec3((2.0 + cos(3.0 * a)) * vec2(cos(2.0 * a), sin(2.0 * a)), -1.2 * sin(3.0 * a)) / 3.0;
}
vec3 strand(float u, float turned) {
  float a = u * TAU * 1.6 + turned;
  return vec3(0.34 * cos(a), (u - 0.5) * 2.0, 0.34 * sin(a));
}
/** A tube of glass around a line. */
/** The middle of the tube at this point: its slope points away from it. */
vec3 hub;
vec3 tube(vec3 here, vec3 ahead, float v, float width) {
  vec3 way = normalize(ahead - here);
  vec3 side = normalize(cross(way, vec3(0.13, 0.31, 0.94)));
  vec3 up = cross(way, side);
  hub = here;
  return here + (side * cos(v * TAU) + up * sin(v * TAU)) * width;
}
vec3 surface(int kind, vec2 g, float own) {
  if (kind == ${String(KNOT)}) return tube(knot(g.x), knot(g.x + 0.002), g.y, 0.2 + 0.03 * sin(g.x * TAU * 3.0 + uTime * 0.6));
  if (kind == ${String(RIBBON)}) {
    // Three half turns before it meets itself again.
    float a = g.x * TAU, twist = a * 1.5 + uTime * 0.2;
    float across = (g.y - 0.5) * 0.85;
    float far = 1.0 + across * cos(twist);
    return vec3(far * cos(a), far * sin(a), across * sin(twist) + 0.16 * sin(a * 2.0));
  }
  if (kind == ${String(STRAND)} || kind == ${String(OTHER_STRAND)}) {
    float turned = kind == ${String(STRAND)} ? 0.0 : 3.14159;
    return tube(strand(g.x, turned), strand(g.x + 0.004, turned), g.y, 0.055);
  }
  if (kind == ${String(RUNGS)}) return mix(strand(g.x, 0.0), strand(g.x, 3.14159), g.y);
  float up = (g.y - 0.5) * 3.14159, a = g.x * TAU;
  vec3 ball = vec3(cos(up) * cos(a), sin(up), cos(up) * sin(a));
  float wave = kind == ${String(DROP)}
    ? 0.13 * sin(ball.x * 3.4 + uTime * 0.7) * sin(ball.y * 3.1 + uTime * 0.53 + own) + 0.09 * sin(ball.z * 4.3 - uTime * 0.61)
    : 0.02 * sin(ball.y * 4.0 + uTime + own);
  return ball * (1.0 + wave);
}

void main() {
  int kind = int(aThing.w / 10.0);
  float size = aThing.w - float(kind) * 10.0;
  float own = fract(aThing.x * 0.37 + aThing.y * 0.71) * TAU;
  // A narrow screen has the same things, closer together and a little smaller.
  float room = clamp(uScreen.x / 1.7, 0.3, 1.1);
  vec3 place = vec3(aThing.x * room, hang(aThing.y, 3.6, ${HEIGHT.toFixed(1)}), aThing.z);
  size *= mix(0.62, 1.0, smoothstep(0.4, 1.4, uScreen.x));
  place.y += 0.35 * sin(uTime * 0.31 + own);
  // A thing outside the screen folds into one point, before the costly part.
  vec4 middle = toScreen(toCamera(place));
  float reach = size * 1.6 * uScreen.y;
  if (abs(middle.y) > middle.w + reach || abs(middle.x) > middle.w + reach / uScreen.x) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 p = surface(kind, aGrid, own);
  vec3 normal;
  if (kind == ${String(KNOT)} || kind == ${String(STRAND)} || kind == ${String(OTHER_STRAND)})
    normal = normalize(p - hub);
  else {
    // Its slope, from two neighbours. They lie inward at the poles and seams.
    vec2 step_ = vec2(aGrid.x > 0.5 ? -0.004 : 0.004, aGrid.y > 0.5 ? -0.01 : 0.01);
    normal = cross(
      surface(kind, aGrid + vec2(step_.x, 0.0), own) - p,
      surface(kind, aGrid + vec2(0.0, step_.y), own) - p
    ) * sign(step_.x * step_.y);
    normal = length(normal) > 3e-6 ? normalize(normal) : normalize(p);
  }

  // It turns away a little when the pointer comes close.
  vec2 off = place.xy - hand();
  float near = exp(-dot(off, off) / 14.0) * uPointer.z;
  bool upright = kind >= ${String(STRAND)} && kind <= ${String(RUNGS)};
  float tilt = upright ? 0.5 : 0.5 * sin(uTime * 0.13 + own) + 0.5;
  float spin = uTime * (upright ? 0.35 : 0.16) + own + near * 0.9;
  p.xz *= turn(spin);
  normal.xz *= turn(spin);
  p.xy *= turn(tilt);
  normal.xy *= turn(tilt);
  p.yz *= turn(upright ? 0.2 : tilt * 0.8);
  normal.yz *= turn(upright ? 0.2 : tilt * 0.8);
  vec3 seen = toCamera(place + p * size * (1.0 + near * 0.08));
  normal.xz *= turn(uView.x);
  normal.yz *= turn(uView.y);
  gl_Position = toScreen(seen);
  vNormal = normal;
  vSeen = seen;
  vGrid = aGrid;
  vKind = float(kind);
  vLight = 0.8 + near * 0.5;
}
`;

const FRAGMENT = /* glsl */ `
in vec3 vNormal;
in vec3 vSeen;
in vec2 vGrid;
in float vKind;
in float vLight;
void main() {
  vec3 look = normalize(vSeen);
  vec3 normal = normalize(vNormal);
  float facing = abs(dot(normal, look));
  float rim = pow(1.0 - facing, 2.6);
  // The film of colour on thin glass changes with the angle.
  float film = 0.5 + 0.5 * sin(facing * 7.0 + vGrid.x * 9.0);
  vec3 tint = mix(mix(uA, uB, film), uC, rim * 0.6);
  // Two lamps, as sharp points of light.
  vec3 back = reflect(look, normal);
  float lamp = pow(max(dot(back, normalize(vec3(-0.5, 0.75, 0.55))), 0.0), 38.0)
    + 0.5 * pow(max(dot(back, normalize(vec3(0.8, -0.3, 0.6))), 0.0), 22.0);
  float light = 0.055 + rim * 0.62;
  if (int(vKind + 0.5) == ${String(RUNGS)}) {
    // Only every few steps is there a rung between the strands.
    float rung = smoothstep(0.32, 0.2, abs(fract(vGrid.x * 17.0) - 0.5));
    light = rung * 0.34;
    lamp *= rung;
  }
  if (int(vKind + 0.5) == ${String(RIBBON)})
    light += 0.32 * smoothstep(0.035, 0.0, min(vGrid.y, 1.0 - vGrid.y));
  tint = mix(tint, vec3(1.0), min(1.0, lamp) * mix(0.35, 0.85, uDark));
  color = ink(tint, min(1.0, light + lamp * 0.7) * vLight);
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

const glass = (narrow: boolean): Layer => ({
  vertex: VERTEX,
  fragment: FRAGMENT,
  shape: {
    name: "aGrid",
    size: 2,
    data: narrow ? grid(90, 12) : grid(150, 16),
  },
  copies: {
    name: "aThing",
    size: 4,
    data: Float32Array.from(
      THINGS.flatMap(([x, y, z, kind, size]) => [x, y, z, kind * 10 + size]),
    ),
  },
  mode: "strip",
});

export const fps = 60;

export const createScene: CreateScene = (canvas, { narrow }) =>
  createLayers(canvas, [...webLayers(narrow), glass(narrow)], {
    distance: 14,
    sway: 0.07,
  });
