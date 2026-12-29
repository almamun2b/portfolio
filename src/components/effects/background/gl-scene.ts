import {
  attribute,
  clear,
  createProgram,
  getContext,
  release,
  resizeCanvas,
  type View,
} from "./gl";
import type { Scene } from "./stage";

/** One thing in a scene: a shape, drawn many times by its own shaders. */
export interface Layer {
  vertex: string;
  fragment: string;
  /** Points of the shape itself: `size` numbers for each. */
  shape: { name: string; size: number; data: Float32Array };
  /** What differs from copy to copy: `size` numbers for each. */
  copies: { name: string; size: number; data: Float32Array };
  mode: "triangles" | "strip";
  /** It hides what lies behind it, among the solid layers of the scene. */
  solid?: boolean;
}

/** Builds a scene out of layers, drawn in order. Undefined without WebGL 2. */
export function createLayers(
  canvas: HTMLCanvasElement,
  layers: readonly Layer[],
  view: View,
): Scene | undefined {
  const gl = getContext(canvas);
  if (!gl) return undefined;

  const built = layers.map((layer) => {
    const { vertex, fragment, shape, copies, mode, solid = false } = layer;
    const vertices = gl.createVertexArray();
    gl.bindVertexArray(vertices);
    attribute(gl, 0, shape.data, shape.size);
    attribute(gl, 1, copies.data, copies.size, true);
    return {
      program: createProgram(gl, vertex, fragment, [shape.name, copies.name]),
      vertices,
      solid,
      mode: mode === "strip" ? gl.TRIANGLE_STRIP : gl.TRIANGLES,
      points: shape.data.length / shape.size,
      count: copies.data.length / copies.size,
    };
  });

  return {
    ready: Promise.all(built.map(({ program }) => program.ready)).then(
      () => undefined,
    ),
    resize(width, height, ratio) {
      resizeCanvas(gl, width, height, ratio);
    },
    recolor(palette) {
      for (const { program } of built) program.recolor(palette);
    },
    draw(frame) {
      clear(gl);
      for (const { program, vertices, solid, mode, points, count } of built) {
        if (solid) gl.enable(gl.DEPTH_TEST);
        else gl.disable(gl.DEPTH_TEST);
        program.use();
        program.view(frame, view);
        gl.bindVertexArray(vertices);
        gl.drawArraysInstanced(mode, 0, points, count);
      }
    },
    dispose() {
      for (const { program } of built) program.dispose();
      release(gl);
    },
  };
}

/** `count` × `size` random numbers from 0 to 1, the same on every visit. */
export function seeds(count: number, size: number): Float32Array {
  // A small generator with a fixed start, so a scene always has the shape it
  // was designed (and previewed) with.
  let state = 20_251;
  return Float32Array.from({ length: count * size }, () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  });
}

/** A band of `steps` pieces: x runs along it from 0 to 1, y is -1 or 1. */
export function band(steps: number): Float32Array {
  const data = new Float32Array((steps + 1) * 4);
  for (let i = 0; i <= steps; i++)
    data.set([i / steps, -1, i / steps, 1], i * 4);
  return data;
}
