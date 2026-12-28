import type { Layer } from "../gl-scene";
import { band, seeds } from "../gl-scene";
import { PLACE } from "./camera";

// The lines of the orbits, the belt of asteroids, a comet on its long way
// around the sun, and now and then a shooting star.

const ORBIT: Pick<Layer, "vertex" | "fragment"> = {
  vertex: /* glsl */ `
in vec2 aAlong;
in float aFar;
out float vSide;
out float vLight;
${PLACE}
void main() {
  float a = aAlong.x * TAU;
  vec4 at = look(orbit(vec3(cos(a), 0.0, sin(a)) * aFar));
  vec4 next = look(orbit(vec3(cos(a + 0.01), 0.0, sin(a + 0.01)) * aFar));
  vec2 way = (next.xy / next.w - at.xy / at.w) * uScreen.zw;
  vec2 across = vec2(-way.y, way.x) / max(length(way), 0.0001);
  at.xy += across * aAlong.y * 2.4 / uScreen.zw * at.w;
  gl_Position = at;
  vSide = aAlong.y;
  // Fainter on the far side of the sun.
  vLight = mix(0.2, 0.6, 0.5 + 0.5 * sin(a)) * passing(at);
}
`,
  fragment: /* glsl */ `
in float vSide;
in float vLight;
void main() {
  color = ink(mix(uA, uB, 0.6), smoothstep(1.0, 0.2, abs(vSide)) * vLight);
}
`,
};

const ASTEROID: Pick<Layer, "vertex" | "fragment"> = {
  vertex: /* glsl */ `
in vec2 aCorner;
in vec4 aRock;
out vec2 vAt;
out float vOwn;
out float vLight;
${PLACE}
void main() {
  float far = 7.0 + (aRock.y + aRock.z - 1.0) * 0.75;
  float a = aRock.x * TAU - uTime * 0.019 * (1.2 - (far - 7.0) * 0.3);
  vec3 p = vec3(cos(a) * far, (aRock.w - 0.5) * 0.35, sin(a) * far);
  vec4 at = look(orbit(p));
  float size = mix(0.9, 2.6, pow(fract(aRock.w * 37.0), 4.0)) * uScreen.w / 900.0 + 0.4;
  at.xy += aCorner * size / uScreen.zw * at.w * 2.0;
  gl_Position = at;
  vAt = aCorner;
  vOwn = fract(aRock.w * 71.0);
  vLight = passing(at);
}
`,
  fragment: /* glsl */ `
in vec2 vAt;
in float vOwn;
in float vLight;
void main() {
  float rock = smoothstep(1.0, 0.5, length(vAt));
  vec3 stone = mix(vec3(0.46, 0.40, 0.35), vec3(0.80, 0.72, 0.62), vOwn);
  color = vec4(stone, 1.0) * rock * (0.2 + 0.5 * vOwn) * vLight * uCalm;
}
`,
};

const COMET: Pick<Layer, "vertex" | "fragment"> = {
  vertex: /* glsl */ `
in vec2 aAlong;
in float aTail; // 0: straight and blue, 1: bent and golden, 2: the head
out vec2 vAt;
out float vTail;
out float vLight;
${PLACE}
void main() {
  // A long, narrow way: slow far out, quick around the sun.
  float t = uTime * 0.045 + 0.9;
  float a = t + 0.75 * sin(t);
  vec3 head = vec3(cos(a) * 13.0 - 9.6, 1.6 * sin(a), sin(a) * 6.5);
  float far = length(head);
  float long_ = mix(5.2, 1.2, smoothstep(3.0, 16.0, far));
  vec3 away = head / far;
  vec3 back = normalize(vec3(sin(a) * 13.0, 0.0, -cos(a) * 6.5));
  float x = aAlong.x;
  vec3 p = head + away * x * long_ + back * (aTail == 1.0 ? x * x * long_ * 0.42 : 0.0);
  vec4 at = look(orbit(p));
  vec4 next = look(orbit(p + away * 0.05));
  vec2 way = (next.xy / next.w - at.xy / at.w) * uScreen.zw;
  vec2 across = vec2(-way.y, way.x) / max(length(way), 0.0001);
  float wide = (aTail == 1.0 ? mix(0.05, 0.62, x) : mix(0.04, 0.26, x)) * uScreen.y / 30.0;
  at.xy += across * aAlong.y * wide * vec2(1.0 / uScreen.x, 1.0) * at.w;
  if (aTail == 2.0) {
    at = look(orbit(head));
    at.xy += vec2(aAlong.x * 2.0 - 1.0, aAlong.y) * 0.034 * vec2(1.0 / uScreen.x, 1.0) * at.w;
  }
  gl_Position = at;
  vAt = aAlong;
  vTail = aTail;
  vLight = mix(1.0, 0.45, smoothstep(4.0, 18.0, far)) * passing(at);
}
`,
  fragment: /* glsl */ `
in vec2 vAt;
in float vTail;
in float vLight;
void main() {
  if (vTail > 1.5) {
    float away = length(vec2(vAt.x * 2.0 - 1.0, vAt.y));
    float head = exp(-away * away * 26.0) + 0.35 * exp(-away * away * 6.0);
    color = ink(mix(mix(uA, uB, 0.5), vec3(0.86, 0.95, 1.0), mix(0.4, 1.0, uDark)), min(1.0, head) * vLight);
    return;
  }
  float tail = exp(-vAt.y * vAt.y * 4.5) * pow(1.0 - vAt.x, 1.7);
  vec3 tint = vTail > 0.5 ? vec3(1.0, 0.86, 0.62) : vec3(0.45, 0.72, 1.0);
  color = ink(tint, tail * vLight * (vTail > 0.5 ? 0.24 : 0.38));
}
`,
};

const METEOR: Pick<Layer, "vertex" | "fragment"> = {
  vertex: /* glsl */ `
in vec2 aAlong;
in float aEvery; // seconds from one to the next
out vec2 vAt;
out float vLight;
void main() {
  float turn_ = floor(uTime / aEvery);
  float gone = (uTime - turn_ * aEvery) / 0.95; // It lasts less than a second.
  vec3 own = fract(sin(vec3(turn_, turn_ + 3.7, turn_ + 8.1) * (12.99 + aEvery)) * 4375.85);
  vec2 from = vec2(own.x * 1.7 - 0.6, 0.35 + own.y * 0.7);
  vec2 way = normalize(vec2(-0.9 + own.z * 0.5, -0.45));
  float at = gone * 0.95 - (1.0 - aAlong.x) * 0.34 * min(1.0, gone * 3.0);
  vec2 p = from + way * at * vec2(1.0 / uScreen.x, 1.0) * 1.2;
  p += vec2(-way.y / uScreen.x, way.x) * aAlong.y * 0.0042;
  gl_Position = gone < 1.0 ? vec4(p, 0.0, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
  vAt = aAlong;
  vLight = sin(clamp(gone, 0.0, 1.0) * 3.14159);
}
`,
  fragment: /* glsl */ `
in vec2 vAt;
in float vLight;
void main() {
  float streak = vAt.x * vAt.x * (1.0 - vAt.y * vAt.y);
  color = ink(mix(uB, vec3(0.93, 0.96, 1.0), mix(0.2, 1.0, uDark)), streak * vLight * 0.9);
}
`,
};

const SQUARE = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

/** What lies behind the planets, and what flies in front of them. */
export function smallThings(
  orbits: readonly number[],
  narrow: boolean,
): { behind: Layer[]; before: Layer[] } {
  return {
    behind: [
      {
        ...ORBIT,
        shape: { name: "aAlong", size: 2, data: band(narrow ? 120 : 200) },
        copies: { name: "aFar", size: 1, data: Float32Array.from(orbits) },
        mode: "strip",
      },
      {
        ...ASTEROID,
        shape: { name: "aCorner", size: 2, data: SQUARE },
        copies: { name: "aRock", size: 4, data: seeds(narrow ? 500 : 1300, 4) },
        mode: "strip",
      },
    ],
    before: [
      {
        ...COMET,
        shape: { name: "aAlong", size: 2, data: band(24) },
        copies: { name: "aTail", size: 1, data: new Float32Array([1, 0, 2]) },
        mode: "strip",
      },
      {
        ...METEOR,
        shape: { name: "aAlong", size: 2, data: band(1) },
        copies: {
          name: "aEvery",
          size: 1,
          data: new Float32Array([9.7, 23.3]),
        },
        mode: "strip",
      },
    ],
  };
}
