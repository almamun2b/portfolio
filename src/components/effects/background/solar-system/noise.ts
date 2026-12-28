/** Clouds, rock and gas: smooth random numbers in space, for the shaders. */
export const NOISE = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1130, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 o = vec2(0.0, 1.0);
  return mix(
    mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y),
    mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + o.yyy), f.x), f.y),
    f.z
  );
}
/** Several sizes of it on top of each other, from 0 to 1. */
float layers(vec3 p, int count) {
  float sum = 0.0, part = 0.5;
  for (int i = 0; i < count; i++) {
    sum += part * noise(p);
    p = p * 2.03 + 17.1;
    part *= 0.5;
  }
  return sum / (1.0 - part * 2.0);
}
/** Bowls with a raised rim, one in every other cell. */
float craters(vec3 p) {
  vec3 cell = floor(p), at = fract(p);
  float ground = 0.0;
  for (int x = -1; x <= 1; x++)
    for (int y = -1; y <= 1; y++)
      for (int z = -1; z <= 1; z++) {
        vec3 o = vec3(float(x), float(y), float(z));
        float own = hash(cell + o);
        vec3 middle = o + 0.25 + 0.5 * vec3(own, fract(own * 17.0), fract(own * 57.0));
        float size = 0.22 + 0.26 * fract(own * 91.0);
        float far = length(at - middle) / size;
        ground += smoothstep(1.25, 1.0, far) * smoothstep(0.75, 1.0, far) * 0.6
          - smoothstep(0.95, 0.5, far) * 0.7;
      }
  return ground;
}
`;
