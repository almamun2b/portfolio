import type { Layer } from "./gl-scene";

// The country the flock of "Murmuration" flies over, as one flat picture behind
// it: a few stars, and far hills with mist between them. All of it is barely
// there; it is only meant to fill the empty parts of the page with a place.

const VERTEX = /* glsl */ `
in vec2 aCorner;
in float aOnce;
out vec2 vAt;
out vec3 vWay; // how far the picture moved: across, down, and nearer
flat out vec2 vScreen;
flat out float vTime;
void main() {
  gl_Position = vec4(aCorner, 0.0, 1.0);
  vAt = aCorner * vec2(uScreen.x, 1.0);
  vWay = vec3(uView.x * 3.0 + uTime * 0.004, uView.y * 1.6, uScroll + aOnce);
  vScreen = uScreen.zw;
  vTime = uTime;
}
`;

const FRAGMENT = /* glsl */ `
in vec2 vAt;
in vec3 vWay;
flat in vec2 vScreen;
flat in float vTime;

float chance(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
/** Smooth hills and valleys along a line, from 0 to 1. */
float rolling(float x, float own) {
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(chance(vec2(i, own)), chance(vec2(i + 1.0, own)), f);
}
float ridge(float x, float own) {
  return rolling(x, own) * 0.56 + rolling(x * 2.3 + 7.0, own) * 0.27
    + rolling(x * 5.1 + 3.0, own) * 0.12 + rolling(x * 12.0, own) * 0.05;
}
/** Small stars, one in some of the squares of a grid. */
float stars(vec2 p, float cells) {
  vec2 cell = floor(p * cells), in_ = fract(p * cells) - 0.5;
  float own = chance(cell);
  vec2 at = (vec2(chance(cell + 17.0), chance(cell + 31.0)) - 0.5) * 0.7;
  float pixels = length(in_ - at) / cells * vScreen.y * 0.5;
  float twinkle = 0.65 + 0.35 * sin(vTime * (0.4 + own) + own * 60.0);
  return step(0.8, own) * smoothstep(1.5, 0.3, pixels) * twinkle;
}

void main() {
  float light = 0.0, hue = 0.0;
  vec2 sky = vAt - vec2(vWay.x * 0.25, vWay.y * 0.4 - vWay.z * 0.05);
  light += (stars(sky, 7.0) * 0.4 + stars(sky + 40.0, 12.0) * 0.22);

  // Five ranges, the farthest first; a nearer one hides what is behind it.
  for (int i = 0; i < 5; i++) {
    float near = float(i) / 4.0;
    float own = float(i) * 3.7 + 1.0;
    // Scrolling lifts the near hills more than the far ones, and only so far.
    float lift = (1.0 - exp(-vWay.z * 0.35)) * mix(0.05, 0.34, near);
    float x = vAt.x + vWay.x * mix(0.3, 1.5, near) + own * 5.0;
    float top = mix(-0.24, -0.98, near) + lift - vWay.y * mix(0.3, 0.8, near)
      + ridge(x * mix(1.5, 0.8, near), own) * mix(0.34, 0.5, near);
    float under = top - vAt.y;
    float pixel = 2.0 / vScreen.y;
    float inside = smoothstep(-pixel, pixel, under);
    light *= 1.0 - inside * 0.9;
    // The last light along the edge, and mist that lies in the valley.
    light += smoothstep(pixel * 1.6, 0.0, abs(under)) * mix(0.08, 0.16, near);
    light += inside * exp(-under * mix(7.0, 4.0, near)) * mix(0.008, 0.016, near);
    hue = mix(hue, near, inside);
  }
  // Without a little noise so faint a slope would show as steps.
  float grain = (chance(gl_FragCoord.xy * 0.013) - 0.5) / 255.0;
  color = ink(mix(uB, uA, hue), light);
  color.rgb = max(vec3(0.0), color.rgb + grain * step(0.001, light));
}
`;

export const duskLayer: Layer = {
  vertex: VERTEX,
  fragment: FRAGMENT,
  shape: {
    name: "aCorner",
    size: 2,
    data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
  },
  copies: { name: "aOnce", size: 1, data: new Float32Array([0]) },
  mode: "strip",
};
