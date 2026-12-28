import { attribute, createProgram, type Program } from "../gl";
import { seeds } from "../gl-scene";
import { NOISE } from "./noise";

// What lies behind the solar system: our own galaxy from the inside. The Milky
// Way is painted once, small, into a picture of its own, because the clouds in
// it cost too much to work out for every frame.

/** The Milky Way crosses the screen along this line. */
const LANE = /* glsl */ `
/** Across the band (0 in its middle), and along it. */
vec2 lane(vec2 p) {
  p -= vec2(0.25, 0.0);
  p *= turned(0.62);
  return vec2(p.y + 0.09 * sin(p.x * 1.3), p.x);
}
`;
const TURNED = /* glsl */ `
mat2 turned(float angle) {
  float s = sin(angle), c = cos(angle);
  return mat2(c, -s, s, c);
}
`;

const FLAT_VERTEX = /* glsl */ `
in vec2 aCorner;
out vec2 vAt;
void main() {
  vAt = aCorner;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}
`;

const PAINT = /* glsl */ `
in vec2 vAt;
uniform vec4 uScreen;
${TURNED}${LANE}${NOISE}
void main() {
  vec2 p = vAt * vec2(uScreen.x, 1.0) * 1.15;
  vec2 at = lane(p);
  vec3 q = vec3(p * 1.7, 3.0);
  float cloud = layers(q * 1.5 + layers(q * 2.2, 4) * 1.4, 6);
  float fine = layers(q * 5.0 + 9.0, 5);
  // Widest and warmest toward the middle of the galaxy.
  float core = exp(-pow(at.y - 0.35, 2.0) * 0.9);
  float width = mix(0.20, 0.36, core);
  float glow = exp(-pow(at.x / width, 2.0));
  float dust = smoothstep(0.42, 0.70, layers(vec3(at.x * 5.5, at.y * 1.9, 8.0) + cloud * 1.6, 6))
    * exp(-pow(at.x / (width * 0.55), 2.0));
  float light = glow * (0.30 + 0.95 * smoothstep(0.25, 0.8, cloud)) * (0.75 + 0.5 * fine);
  vec3 tint = mix(vec3(0.42, 0.50, 0.95), vec3(1.0, 0.80, 0.62), core * glow);
  vec3 sky = tint * light * (0.34 + 0.4 * core) * (1.0 - 0.86 * dust);
  // Clouds of gas where stars are born: rose, and blue around them.
  float born = smoothstep(0.60, 0.80, layers(q * 1.9 + 21.0, 5)) * exp(-pow(at.x / 0.42, 2.0));
  sky += vec3(0.95, 0.30, 0.52) * born * 0.34;
  float far = smoothstep(0.55, 0.85, layers(vec3(p * 0.9, 40.0), 5));
  sky += mix(uA, vec3(0.16, 0.36, 0.82), 0.45) * far * 0.20;
  float strength = max(sky.r, max(sky.g, sky.b));
  // On a light page it is a wash of the same shape, in the theme's colours.
  vec3 wash = mix(uB, mix(uA, vec3(0.95, 0.45, 0.62), 0.5), clamp(born + core * 0.4, 0.0, 1.0));
  float ink_ = clamp(light * 0.20 * (1.0 - 0.5 * dust) + born * 0.14 + far * 0.05, 0.0, 0.3);
  color = mix(vec4(wash * ink_, ink_), vec4(sky, strength * 0.25), uDark);
}
`;

const SHOW = /* glsl */ `
in vec2 vAt;
uniform sampler2D uPicture;
uniform vec3 uPan;
uniform float uLight;
void main() {
  vec2 at = (vAt / uPan.z + uPan.xy) * 0.46 + 0.5;
  color = texture(uPicture, at) * uCalm * uLight;
}
`;

const STAR_VERTEX = /* glsl */ `
in vec2 aCorner;
in vec4 aStar; // place, size, own number
uniform vec3 uPan;
out vec2 vAt;
out vec3 vTint;
out float vLight;
void main() {
  // The nearer a star, the more it moves: that is what gives the sky depth.
  float depth = 0.6 + aStar.z;
  vec2 at = aStar.xy - uPan.xy * depth;
  at.y = mod(at.y + 1.1, 2.2) - 1.1;
  at *= 1.0 + (uPan.z - 1.0) * depth;
  float large = step(0.965, fract(aStar.w * 7.0));
  float size = mix(1.5, 2.6, aStar.z) + large * 7.0;
  gl_Position = vec4(at + aCorner * size / uScreen.zw * 2.0, 0.0, 1.0);
  vAt = aCorner;
  // From cool red stars to hot blue ones.
  float heat = fract(aStar.w * 31.0);
  vTint = heat < 0.5 ? mix(vec3(1.0, 0.72, 0.50), vec3(1.0, 0.96, 0.90), heat * 2.0)
    : mix(vec3(1.0, 0.96, 0.90), vec3(0.66, 0.78, 1.0), heat * 2.0 - 1.0);
  float twinkle = 0.72 + 0.28 * sin(uTime * (0.7 + 2.2 * fract(aStar.w * 13.0)) + aStar.w * 90.0);
  vLight = mix(0.28, 0.85, aStar.z * aStar.z) * twinkle * (1.0 + large * 0.3);
  vAt *= 1.0 + large * 1.4;
}
`;
const STAR_FRAGMENT = /* glsl */ `
in vec2 vAt;
in vec3 vTint;
in float vLight;
void main() {
  float away = length(vAt);
  float star = away * away * 3.2;
  float shine = exp(-star * 2.4)
    + 0.22 * exp(-abs(vAt.x * vAt.y) * 46.0 - away * 2.4) * step(1.2, max(abs(vAt.x), abs(vAt.y)) + 1.2 - away * 0.0);
  vec3 tint = mix(mix(uA, uB, 0.5), vTint, uDark);
  color = ink(tint, min(1.0, shine * vLight * mix(0.55, 1.0, uDark)));
}
`;

/** Stars everywhere, and most of them along the Milky Way. */
function createStars(count: number): Float32Array {
  const random = seeds(count, 5);
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const [a = 0, b = 0, c = 0, d = 0, e = 0] = random.subarray(i * 5);
    let [x, y] = [a * 2.3 - 1.15, b * 2.2 - 1.1];
    if (i % 5 < 2) {
      // Near the band: along it, and a little to either side.
      const along = (a - 0.5) * 3.6;
      const across = (b + e - 1) * 0.42 - 0.09 * Math.sin(along * 1.3);
      x = (0.25 + along * Math.cos(0.62) - across * Math.sin(0.62)) / 1.7;
      y = along * Math.sin(0.62) + across * Math.cos(0.62);
    }
    data.set([x, y, c * c, d], i * 4);
  }
  return data;
}

const SQUARE = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

export function createSky(gl: WebGL2RenderingContext, narrow: boolean) {
  const paint = createProgram(gl, FLAT_VERTEX, PAINT, ["aCorner"]);
  const show = createProgram(gl, FLAT_VERTEX, SHOW, ["aCorner"]);
  const star = createProgram(gl, STAR_VERTEX, STAR_FRAGMENT, [
    "aCorner",
    "aStar",
  ]);
  const programs: Program[] = [paint, show, star];

  const square = gl.createVertexArray();
  gl.bindVertexArray(square);
  attribute(gl, 0, SQUARE, 2);
  const stars = gl.createVertexArray();
  const places = createStars(narrow ? 420 : 1100);
  gl.bindVertexArray(stars);
  attribute(gl, 0, SQUARE, 2);
  attribute(gl, 1, places, 4, true);

  const picture = gl.createTexture();
  const frame = gl.createFramebuffer();
  let stale = true;

  /** Paints the Milky Way at half the size of the screen. */
  function repaint(width: number, height: number) {
    const [w, h] = [Math.max(1, width >> 1), Math.max(1, height >> 1)];
    gl.bindTexture(gl.TEXTURE_2D, picture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      w,
      h,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT],
      [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      picture,
      0,
    );
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    paint.use();
    paint.set("uScreen", width / height, 1, w, h);
    gl.bindVertexArray(square);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    stale = false;
  }

  return {
    programs,
    /** The picture no longer fits: another size, or another theme. */
    renew() {
      stale = true;
    },
    /**
     * `aim` tells a program about the frame; `pan` is how far the sky moved,
     * and its zoom; `light` is how bright the Milky Way may be.
     */
    draw(
      aim: (program: Program) => void,
      pan: readonly [number, number, number],
      light: number,
    ) {
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      if (stale) repaint(width, height);
      aim(show);
      show.set("uPan", ...pan);
      show.set("uLight", light);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.bindVertexArray(square);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
      aim(star);
      star.set("uPan", ...pan);
      gl.bindVertexArray(stars);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, places.length / 4);
    },
  };
}
