// © Md Abdul Mamun

import { createLayers } from "./gl-scene";
import { hangingLayers, type Hanging } from "./hanging";
import type { CreateScene } from "./stage";
import { WEB_DISTANCE, webLayers } from "./web";

// Code web: the drifting dots and their web, with the signs programmers write
// hanging in it, small and in thin lines, between a few wireframe solids.

const THINGS: readonly Hanging[] = [
  { thing: "braces", x: 0.72, y: 4.6, z: -2, size: 0.8 },
  { thing: "tag", x: -0.62, y: -4.6, z: -3, size: 0.85 },
  { thing: "octahedron", x: 0.12, y: -8, z: -12, size: 1.9 },
  { thing: "hexagon", x: 0.86, y: -6.5, z: -8, size: 1.35 },
  { thing: "hash", x: 0.34, y: 9, z: -9, size: 0.9 },
  { thing: "cube", x: -0.84, y: 9.5, z: -14, size: 2 },
  // Further down the page.
  { thing: "parens", x: 0.78, y: -13.5, z: -4, size: 0.85 },
  { thing: "pyramid", x: -0.8, y: -15.5, z: -7, size: 1.6 },
  { thing: "tag", x: 0.7, y: -23, z: -2, size: 0.8 },
  { thing: "cube", x: 0.3, y: -21, z: -16, size: 2.1 },
  { thing: "braces", x: -0.76, y: -25, z: -4, size: 0.9 },
  { thing: "octahedron", x: 0.82, y: 25, z: -9, size: 1.6 },
  { thing: "hash", x: -0.7, y: 20.5, z: -3, size: 0.75 },
  { thing: "hexagon", x: -0.2, y: 24, z: -15, size: 1.9 },
  { thing: "parens", x: 0.66, y: 16.5, z: -5, size: 0.9 },
];

export const fps = 60;
export const copyright = `Code web ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) =>
  createLayers(
    canvas,
    [...webLayers(narrow), ...hangingLayers(THINGS, { glass: false })],
    { distance: WEB_DISTANCE, sway: 0.07, travel: 1, level: 1 },
  );
