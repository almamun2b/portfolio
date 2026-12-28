import { NOISE } from "./noise";

// A planet is a flat square; the shader works out the ball in it, what its
// surface looks like there, and how the sun lights it. These are the only
// colours of the backgrounds that don't come from the theme: people know what
// a planet looks like.

export const KINDS = {
  mercury: 0,
  venus: 1,
  earth: 2,
  mars: 3,
  jupiter: 4,
  saturn: 5,
  uranus: 6,
  neptune: 7,
  moon: 8,
  io: 9,
  europa: 10,
  ganymede: 11,
  callisto: 12,
} as const;
export type Kind = keyof typeof KINDS;

export const PLANET_VERTEX = /* glsl */ `
in vec2 aCorner;
uniform vec4 uBody; // place on screen, radius there, how far the square goes
out vec2 vAt;
void main() {
  vAt = aCorner * uBody.w;
  vec2 size = vAt * uBody.z * vec2(1.0 / uScreen.x, 1.0);
  gl_Position = vec4(uBody.xy + size, 0.0, 1.0);
}
`;

const ROCK = /* glsl */ `
vec3 mercury(vec3 q) {
  float ground = layers(q * 3.0, 5);
  float pits = craters(q * 4.0) + 0.6 * craters(q * 9.0 + 4.0);
  return mix(vec3(0.33, 0.29, 0.27), vec3(0.72, 0.65, 0.58), ground) * (1.0 + pits * 0.32);
}
vec3 venus(vec3 q) {
  vec3 blown = q * vec3(1.6, 3.4, 1.6) + vec3(layers(q * 2.2 + uTime * 0.01, 4) * 1.8);
  float cloud = layers(blown, 5);
  return mix(vec3(0.70, 0.45, 0.20), vec3(0.98, 0.86, 0.60), smoothstep(0.25, 0.75, cloud));
}
vec3 mars(vec3 q) {
  float ground = layers(q * 2.1 + 3.0, 5);
  float dark = smoothstep(0.52, 0.68, layers(q * 1.5 + 9.0, 5));
  vec3 rust = mix(vec3(0.62, 0.27, 0.13), vec3(0.90, 0.53, 0.30), ground);
  rust = mix(rust, vec3(0.30, 0.15, 0.10), dark * 0.7) * (1.0 + craters(q * 5.0) * 0.14);
  float ice = smoothstep(0.86, 0.93, abs(q.y) + 0.08 * (ground - 0.5));
  return mix(rust, vec3(0.95, 0.93, 0.90), ice);
}
vec3 moon(vec3 q) {
  float sea = smoothstep(0.48, 0.62, layers(q * 1.5 + 5.0, 4));
  vec3 grey = mix(vec3(0.74, 0.72, 0.69), vec3(0.40, 0.39, 0.40), sea * 0.85);
  return grey * (1.0 + craters(q * 3.6) * 0.3 + craters(q * 8.0) * 0.16);
}
/** The four large moons of Jupiter. */
vec3 farMoon(vec3 q, int kind) {
  float ground = layers(q * 3.0 + float(kind), 4);
  if (kind == ${String(KINDS.io)}) return mix(vec3(0.95, 0.83, 0.36), vec3(0.72, 0.36, 0.14), smoothstep(0.5, 0.7, ground));
  if (kind == ${String(KINDS.europa)}) return mix(vec3(0.92, 0.89, 0.82), vec3(0.62, 0.42, 0.30), smoothstep(0.04, 0.0, abs(ground - 0.5)) * 0.7);
  if (kind == ${String(KINDS.ganymede)}) return mix(vec3(0.42, 0.37, 0.33), vec3(0.76, 0.71, 0.66), ground);
  return mix(vec3(0.22, 0.20, 0.19), vec3(0.55, 0.50, 0.45), ground) * (1.0 + craters(q * 6.0) * 0.4);
}
`;

const GAS = /* glsl */ `
/** Bands of cloud around the planet, torn a little at their edges. */
float bands(vec3 q, float count, float torn) {
  float wind = layers(vec3(q.x * 3.0, q.y * 11.0, q.z * 3.0) + vec3(uTime * 0.012, 0.0, 0.0), 5) - 0.5;
  return 0.5 + 0.5 * sin(q.y * count + wind * torn);
}
vec3 jupiter(vec3 q) {
  float wide = bands(q, 15.0, 3.6);
  float fine = layers(vec3(q.x * 2.0, q.y * 30.0, q.z * 2.0), 4);
  vec3 gas = mix(vec3(0.62, 0.38, 0.23), vec3(0.94, 0.86, 0.73), smoothstep(0.2, 0.8, wide));
  gas = mix(gas, vec3(0.80, 0.60, 0.42), fine * 0.5);
  gas = mix(gas, vec3(0.52, 0.42, 0.36), smoothstep(0.72, 0.98, abs(q.y)) * 0.7);
  // The Great Red Spot, a storm older than anyone's records.
  vec2 spot = vec2(atan(q.x, q.z) * 0.9, q.y + 0.36) / vec2(0.30, 0.135);
  float eye = length(spot + 0.12 * (fine - 0.5));
  gas = mix(gas, vec3(0.97, 0.90, 0.80), smoothstep(1.45, 1.05, eye) * 0.75);
  return mix(gas, vec3(0.78, 0.29, 0.16), smoothstep(1.05, 0.75, eye) * 0.9);
}
vec3 saturn(vec3 q) {
  float wide = bands(q, 19.0, 1.3);
  vec3 gas = mix(vec3(0.76, 0.61, 0.39), vec3(0.95, 0.86, 0.66), wide);
  return mix(gas, vec3(0.66, 0.60, 0.48), smoothstep(0.7, 1.0, abs(q.y)) * 0.6);
}
vec3 uranus(vec3 q) {
  return mix(vec3(0.50, 0.78, 0.83), vec3(0.76, 0.93, 0.94), 0.35 * bands(q, 7.0, 0.8) + 0.65 * smoothstep(-0.2, 1.0, q.y));
}
vec3 neptune(vec3 q) {
  float wide = bands(q, 9.0, 2.4);
  vec3 gas = mix(vec3(0.10, 0.22, 0.66), vec3(0.28, 0.50, 0.96), wide);
  vec2 spot = vec2(atan(q.x, q.z), q.y + 0.3) / vec2(0.30, 0.13);
  gas = mix(gas, vec3(0.05, 0.11, 0.40), smoothstep(1.1, 0.6, length(spot)) * 0.8);
  float wisps = layers(vec3(q.x * 3.0, q.y * 24.0, q.z * 3.0) + 7.0, 4);
  return mix(gas, vec3(0.92, 0.96, 1.0), smoothstep(0.66, 0.82, wisps) * 0.6);
}
`;

const EARTH = /* glsl */ `
/** Land, sea, ice and weather; also how much of it is open water, and lit at night. */
vec3 earth(vec3 q, out float water, out float lamps) {
  float height = layers(q * 1.55 + vec3(2.3, 7.1, 4.2), 6);
  float land = smoothstep(0.505, 0.525, height);
  float cold = abs(q.y) + 0.12 * (height - 0.5);
  vec3 sea = mix(vec3(0.02, 0.09, 0.28), vec3(0.05, 0.33, 0.52), smoothstep(0.40, 0.51, height));
  float dry = layers(q * 3.1 + 11.0, 4) + 0.35 * smoothstep(0.5, 0.2, abs(abs(q.y) - 0.36));
  vec3 ground = mix(vec3(0.13, 0.34, 0.12), vec3(0.70, 0.56, 0.33), smoothstep(0.55, 0.85, dry));
  ground = mix(ground, vec3(0.42, 0.36, 0.30), smoothstep(0.62, 0.74, height));
  vec3 face = mix(sea, ground, land);
  float ice = smoothstep(0.83, 0.88, cold);
  face = mix(face, vec3(0.93, 0.96, 0.98), ice);
  vec3 wind = q * vec3(2.0, 3.2, 2.0) + vec3(uTime * 0.014, 0.0, uTime * 0.01);
  float cloud = smoothstep(0.50, 0.72, layers(wind + layers(wind * 1.4, 3) * 1.1, 5));
  water = (1.0 - land) * (1.0 - ice) * (1.0 - cloud);
  lamps = land * (1.0 - ice) * (1.0 - cloud) * smoothstep(0.60, 0.72, layers(q * 21.0, 2)) * smoothstep(0.8, 0.4, abs(q.y));
  return mix(face, vec3(1.0), cloud * 0.92);
}
`;

const RINGS = /* glsl */ `
/** How dense the rings are, this many radii out, and their colour. */
vec4 rings(float far, float blur, int kind) {
  if (kind == ${String(KINDS.uranus)}) {
    float thin = smoothstep(0.018 + blur, 0.0, abs(far - 1.78)) * 0.018 / (0.018 + blur * 0.5)
      + 0.5 * smoothstep(0.012 + blur, 0.0, abs(far - 1.62)) * 0.012 / (0.012 + blur * 0.5);
    return vec4(0.70, 0.80, 0.84, thin * 0.5);
  }
  float edge = smoothstep(1.22 - blur, 1.30 + blur, far) * smoothstep(2.27 + blur, 2.24 - blur, far);
  float grain = 0.72 + 0.28 * noise(vec3(far * 46.0, 1.0, 1.0)) * noise(vec3(far * 17.0, 4.0, 1.0)) * 2.0;
  grain = mix(grain, 0.86, smoothstep(0.01, 0.05, blur));
  float inner = mix(0.28, 1.0, smoothstep(1.42, 1.56, far));
  float gap = mix(0.35, 1.0, smoothstep(-blur, 0.025 + blur, abs(far - 1.99) - 0.03)); // Cassini's
  float encke = mix(1.0, smoothstep(0.0, 0.01, abs(far - 2.19) - 0.006), smoothstep(0.02, 0.005, blur));
  return vec4(mix(vec3(0.70, 0.58, 0.42), vec3(0.95, 0.87, 0.71), grain * inner), edge * inner * grain * gap * encke * 0.92);
}
`;

export const PLANET_FRAGMENT = /* glsl */ `
in vec2 vAt;
uniform float uKind;
uniform vec3 uLight; // toward the sun, as the camera sees it
uniform vec3 uPole; // its axis
uniform float uTurn;
uniform vec3 uShow; // how bright, how solid, radii in a pixel
uniform float uTime;
${NOISE}${ROCK}${GAS}${EARTH}${RINGS}
void main() {
  int kind = int(uKind + 0.5);
  float pixel = uShow.z;
  float r2 = dot(vAt, vAt);
  float ball = smoothstep(1.0 + pixel, 1.0 - pixel, sqrt(r2));
  vec3 n = normalize(vec3(vAt, sqrt(max(0.0, 1.0 - r2))));

  // The planet's own directions: its pole, and two along the equator.
  vec3 east = normalize(cross(uPole, vec3(0.02, 0.01, 1.0)));
  vec3 q = vec3(dot(n, east), dot(n, uPole), dot(n, cross(east, uPole)));
  float s = sin(uTurn), c = cos(uTurn);
  q.xz = vec2(q.x * c - q.z * s, q.x * s + q.z * c);

  float water = 0.0, lamps = 0.0;
  vec3 face;
  // Outside the ball there is no surface to work out.
  if (ball <= 0.0) face = vec3(0.0);
  else if (kind == ${String(KINDS.mercury)}) face = mercury(q);
  else if (kind == ${String(KINDS.venus)}) face = venus(q);
  else if (kind == ${String(KINDS.earth)}) face = earth(q, water, lamps);
  else if (kind == ${String(KINDS.mars)}) face = mars(q);
  else if (kind == ${String(KINDS.jupiter)}) face = jupiter(q);
  else if (kind == ${String(KINDS.saturn)}) face = saturn(q);
  else if (kind == ${String(KINDS.uranus)}) face = uranus(q);
  else if (kind == ${String(KINDS.neptune)}) face = neptune(q);
  else if (kind == ${String(KINDS.moon)}) face = moon(q);
  else face = farMoon(q, kind);

  float sun = dot(n, uLight);
  float soft = kind == ${String(KINDS.moon)} || kind == ${String(KINDS.mercury)} ? 0.05 : 0.16;
  float day = smoothstep(-soft, 0.55, sun);
  float night = mix(0.34, 0.035, uDark);
  vec3 lit = face * mix(night, 1.06, day);
  // Balls darken toward their edge; air glows there instead.
  lit *= mix(0.62, 1.0, sqrt(n.z));
  vec3 mirror = reflect(-uLight, n);
  lit += water * pow(max(mirror.z, 0.0), 26.0) * vec3(1.0, 0.93, 0.8) * 0.55 * day;
  // Too small to tell the cities apart, they would only be noise.
  lamps *= smoothstep(0.035, 0.015, pixel) * uDark;
  lit += lamps * (1.0 - smoothstep(-0.25, 0.05, sun)) * vec3(1.0, 0.72, 0.34) * 0.9;

  vec3 air = kind == ${String(KINDS.earth)} ? vec3(0.32, 0.62, 1.0)
    : kind == ${String(KINDS.venus)} ? vec3(1.0, 0.85, 0.55)
    : kind == ${String(KINDS.mars)} ? vec3(0.95, 0.6, 0.4) * 0.5
    : kind == ${String(KINDS.neptune)} ? vec3(0.35, 0.55, 1.0) * 0.8
    : kind == ${String(KINDS.uranus)} ? vec3(0.6, 0.9, 0.95) * 0.6
    : vec3(0.0);
  float edge = pow(1.0 - n.z, 3.0);
  lit += air * edge * (0.15 + 0.85 * day) * 0.75;
  vec4 seen = vec4(lit, 1.0) * ball;
  // The air reaches a little past the ball.
  float past = max(0.0, sqrt(r2) - 1.0);
  float haze = exp(-past * 26.0) * (1.0 - ball) * smoothstep(-0.5, 0.7, dot(normalize(vec3(vAt, 0.0)), uLight));
  seen += vec4(air * haze * 0.6, haze * 0.25 * step(0.01, dot(air, vec3(1.0))));

  if (kind == ${String(KINDS.saturn)} || kind == ${String(KINDS.uranus)}) {
    // The rings lie in the plane of the equator; where does this look meet it?
    float z = -dot(vAt, uPole.xy) / (abs(uPole.z) < 0.02 ? 0.02 : uPole.z);
    vec3 at = vec3(vAt, z);
    float out_ = length(at);
    vec4 ring = rings(out_, min(fwidth(out_), 0.2), kind);
    // The planet's shadow lies across them.
    float along = dot(at, uLight);
    float shade = along < 0.0 ? smoothstep(0.93, 1.03, length(at - uLight * along)) : 1.0;
    ring.rgb *= mix(mix(0.45, 0.12, uDark), 1.0, shade);
    float front = r2 > 1.0 || z > 0.0 ? 1.0 : 0.0;
    float cover = ring.a * front;
    seen = vec4(ring.rgb * cover, cover) + seen * (1.0 - cover);
  }

  // Quieter where people read: darker on a dark page, paler on a light one.
  seen.rgb = mix(vec3(seen.a) * (1.0 - uDark), seen.rgb, uShow.x);
  color = seen * uShow.y;
}
`;

export const SUN_FRAGMENT = /* glsl */ `
in vec2 vAt;
uniform vec3 uShow;
uniform float uTime;
${NOISE}
void main() {
  float far = length(vAt);
  float pixel = uShow.z;
  float ball = smoothstep(1.0 + pixel, 1.0 - pixel, far);
  vec3 n = vec3(vAt, sqrt(max(0.0, 1.0 - far * far)));
  vec3 fire = vec3(0.0);
  if (ball > 0.0) {
    // Hot gas rises, cools and sinks: the grain of the sun.
    vec3 q = n * 3.2 + vec3(uTime * 0.03, 0.0, uTime * 0.02);
    float grain = layers(q + layers(q * 1.7 - uTime * 0.04, 3) * 1.3, 5);
    float spot = smoothstep(0.30, 0.22, layers(n * 2.3 + vec3(uTime * 0.012, 4.0, 1.0), 3));
    fire = mix(vec3(0.95, 0.34, 0.05), vec3(1.0, 0.80, 0.32), smoothstep(0.28, 0.72, grain));
    fire = mix(fire, vec3(1.0, 0.97, 0.80), smoothstep(0.62, 0.85, grain) * 0.8);
    fire = mix(fire, vec3(0.36, 0.10, 0.03), spot * 0.7);
    fire *= mix(0.72, 1.08, n.z);
  }

  // The corona: long, faint rays that slowly change.
  float angle = atan(vAt.y, vAt.x);
  float rays = ball < 1.0 ? layers(vec3(cos(angle) * 2.4, sin(angle) * 2.4, uTime * 0.05), 3) : 0.0;
  float out_ = max(0.0, far - 1.0);
  float glow = exp(-out_ * 7.0) * 0.75 + exp(-out_ * mix(3.4, 1.5, rays)) * 0.30;
  glow *= smoothstep(3.6, 1.8, far) * (1.0 - ball);
  vec3 halo = mix(vec3(1.0, 0.46, 0.14), vec3(1.0, 0.80, 0.45), exp(-out_ * 5.0));
  color = vec4(fire, 1.0) * ball * uShow.x
    + vec4(halo * glow, glow * mix(0.9, 0.35, uDark)) * uShow.x;
}
`;
