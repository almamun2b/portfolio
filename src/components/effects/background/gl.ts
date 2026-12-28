import type { Palette } from "./palette";
import type { Frame } from "./stage";

// Just enough WebGL 2 for the backgrounds. A library would weigh more than a
// hundred times what the scenes do.

export function getContext(canvas: HTMLCanvasElement) {
  return canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
}

/**
 * The start of every vertex shader: the camera. It looks at the middle from
 * `uView.z` away, turned a little by the pointer.
 */
const VERTEX_HEAD = /* glsl */ `#version 300 es
precision highp float;
uniform float uTime;
uniform vec4 uScreen; // width / height, lens, pixels across, pixels down
uniform vec3 uView; // yaw, pitch, distance
uniform vec3 uPointer; // x, y, attention
uniform float uScroll;

const float TAU = 6.28318530718;

mat2 turn(float angle) {
  float s = sin(angle), c = cos(angle);
  return mat2(c, s, -s, c);
}
vec3 toCamera(vec3 p) {
  p.xz *= turn(uView.x);
  p.yz *= turn(uView.y);
  p.z -= uView.z;
  return p;
}
vec4 toScreen(vec3 p) {
  float lens = uScreen.y;
  return vec4(p.x * lens / uScreen.x, p.y * lens, -p.z * 1.002 - 0.2, -p.z);
}
`;

const FRAGMENT_HEAD = /* glsl */ `#version 300 es
precision highp float;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform float uDark; // 1 on a dark page, 0 on a light one
uniform float uCalm; // how strong the light may be, so that text stays readable
out vec4 color;
/** Light is added to a dark page; on a light one it has to cover. */
vec4 ink(vec3 rgb, float alpha) {
  alpha *= uCalm;
  return vec4(rgb * alpha, alpha * mix(1.0, 0.55, uDark));
}
`;

export interface Program {
  ready: Promise<void>;
  use: () => void;
  set: (name: string, ...values: number[]) => void;
  view: (frame: Frame, distance: number, sway: number) => void;
  recolor: (palette: Palette) => void;
  dispose: () => void;
}

/** Waits for the graphics card without making the page wait for it. */
async function linked(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (
    parallel &&
    !gl.isContextLost() &&
    !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)
  )
    await new Promise((resolve) => setTimeout(resolve, 10));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? "The shaders don't link.");
}

/** Builds a program. `attributes` get the locations 0, 1, … in this order. */
export function createProgram(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
  attributes: readonly string[],
): Program {
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, VERTEX_HEAD + vertex],
    [gl.FRAGMENT_SHADER, FRAGMENT_HEAD + fragment],
  ] as const;
  for (const [type, source] of shaders) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader); // Goes when the program does.
  }
  attributes.forEach((name, i) => {
    gl.bindAttribLocation(program, i, name);
  });
  gl.linkProgram(program);

  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    let found = places.get(name);
    if (found === undefined) {
      found = gl.getUniformLocation(program, name);
      places.set(name, found);
    }
    return found;
  };
  const set = (name: string, ...values: number[]) => {
    const [x = 0, y = 0, z = 0, w = 0] = values;
    if (values.length === 1) gl.uniform1f(place(name), x);
    else if (values.length === 3) gl.uniform3f(place(name), x, y, z);
    else gl.uniform4f(place(name), x, y, z, w);
  };
  return {
    ready: linked(gl, program),
    set,
    use() {
      gl.useProgram(program);
    },
    view(frame, distance, sway) {
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      const aspect = width / height;
      // A tall, narrow screen gets a wider lens, or it would see only the middle.
      set("uScreen", aspect, aspect < 1 ? 1.35 : 1.75, width, height);
      set("uTime", frame.time);
      set("uView", frame.eased.x * sway, -frame.eased.y * sway * 0.7, distance);
      set("uPointer", frame.eased.x, frame.eased.y, frame.attention);
      set("uScroll", frame.scroll);
      // Brightest at the top of a page, and quieter where people read.
      const read = Math.min(1, Math.max(0, frame.scroll));
      set("uCalm", (aspect < 1 ? 0.8 : 1) * (1 - 0.4 * read));
    },
    recolor({ a, b, c, dark }) {
      gl.useProgram(program);
      set("uA", ...a);
      set("uB", ...b);
      set("uC", ...c);
      set("uDark", dark ? 1 : 0);
    },
    dispose() {
      gl.deleteProgram(program);
    },
  };
}

/** A buffer of numbers, `size` of them per vertex (or per copy). */
export function attribute(
  gl: WebGL2RenderingContext,
  location: number,
  data: Float32Array,
  size: number,
  perCopy = false,
): void {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  if (perCopy) gl.vertexAttribDivisor(location, 1);
}

/** The canvas's pixels follow its size on the page. */
export function resizeCanvas(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
  ratio: number,
): void {
  const { canvas } = gl;
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  gl.viewport(0, 0, canvas.width, canvas.height);
}

/** Starts a frame: an empty canvas, and new light on top of what is there. */
export function clear(gl: WebGL2RenderingContext): void {
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

export function release(gl: WebGL2RenderingContext): void {
  gl.getExtension("WEBGL_lose_context")?.loseContext();
}
