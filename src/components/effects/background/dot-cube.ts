// © Md Abdul Mamun

import { createLayers } from "./gl-scene";
import type { CreateScene } from "./stage";

// Dot cube: a hollow cube of dots with a smaller one inside it. It turns slowly,
// and now and then turns inside out: a wave runs through it, in which the inner
// dots come out and the outer ones go in, until each cube is the other. Scrolling
// does both too.

/** Dots along an edge. */
const SIDE = { wide: 12, narrow: 9 };

/**
 * The dots on the six faces of both cubes: x, y and z from -1 to 1, and which
 * cube they begin in (0 is the inner one).
 */
export function cubeDots(side: number): Float32Array {
  const dots: number[] = [];
  const at = (i: number) => (i / (side - 1)) * 2 - 1;
  const edge = (i: number) => i === 0 || i === side - 1;
  for (const cube of [0, 1])
    for (let i = 0; i < side; i++)
      for (let j = 0; j < side; j++)
        for (let k = 0; k < side; k++)
          if (edge(i) || edge(j) || edge(k))
            dots.push(at(i), at(j), at(k), cube);
  return Float32Array.from(dots);
}

const VERTEX = /* glsl */ `
in vec2 aCorner;
in vec4 aDot;
out vec2 vAt;
out float vHue;
out float vLight;

/** How far out a dot is: 0 on the inner cube, 1 on the outer one. */
float outward(vec4 dot_) {
  float t = uTime / 16.0 + uScroll * 0.45;
  // The wave comes from one corner, and then the cube rests for a while.
  float late = 0.5 + dot(dot_.xyz, vec3(0.2, 0.17, 0.13));
  float way = smoothstep(0.0, 1.0, (fract(t) - 0.35 - late * 0.35) / 0.3);
  // There on one turn and back on the next.
  float there = mod(floor(t), 2.0) < 0.5 ? way : 1.0 - way;
  return abs(dot_.w - there);
}

void main() {
  float far = outward(aDot);
  vec3 at = aDot.xyz * mix(1.55, 3.7, far);
  // The inner cube stands at an angle to the outer one, so the way is a spiral.
  at.xy *= turn((1.0 - far) * 0.8);
  at.yz *= turn(0.5 + uTime * 0.035 + uScroll * 0.55);
  at.xz *= turn(0.6 + uTime * 0.06 + uScroll * 0.8);

  vec3 seen = toCamera(at);
  // Beside the text, first on one side and then on the other. A phone has no
  // room beside it, so there it is below.
  float wide = smoothstep(0.8, 1.5, uScreen.x);
  seen.x += 5.4 * wide * cos(uScroll * 0.75);
  seen.y -= 3.4 * (1.0 - wide) * cos(uScroll * 0.75);

  float near = nearHand(seen, 2.0);
  seen.xy += (handAt(seen.z) - seen.xy) * near * 0.1;
  float depth = smoothstep(-20.0, -8.5, seen.z);
  // A slow swell runs through the dots, and those at the pointer grow.
  float swell = sin(uTime * 0.7 + dot(at, vec3(0.5, 0.7, 0.3)));
  float size = mix(0.024, 0.052, depth) * (1.0 + 0.2 * swell + 1.8 * near);
  size = max(size, 1.5 * -seen.z / (uScreen.y * uScreen.w));

  gl_Position = toScreen(seen + vec3(aCorner * size * 1.5, 0.0));
  vAt = aCorner * 1.5;
  vHue = 0.5 + 0.5 * sin(dot(at, vec3(0.22, 0.3, 0.12)));
  // The inner cube has its dots closer together, so each gets less light.
  vLight = mix(0.08, 0.25, depth) * mix(0.75, 1.0, far) * (1.0 + 0.15 * swell) + near * 0.2;
}
`;

const FRAGMENT = /* glsl */ `
in vec2 vAt;
in float vHue;
in float vLight;
void main() {
  // Dots cover each other instead of adding up: many of them stand in a row
  // behind each other when a face is seen from its side.
  float cover = smoothstep(1.2, 0.8, length(vAt)) * vLight * uCalm;
  color = vec4(mix(uA, uB, vHue) * cover, cover);
}
`;

export const fps = 60;
export const copyright = `Dot cube ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) =>
  createLayers(
    canvas,
    [
      {
        vertex: VERTEX,
        fragment: FRAGMENT,
        shape: {
          name: "aCorner",
          size: 2,
          data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        },
        copies: {
          name: "aDot",
          size: 4,
          data: cubeDots(narrow ? SIDE.narrow : SIDE.wide),
        },
        mode: "strip",
      },
    ],
    { distance: 14, sway: 0.16, travel: 1, level: 1 },
  );
