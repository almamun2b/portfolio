// © Md Abdul Mamun

import { duskLayers } from "./dusk";
import { createLayers, seeds } from "./gl-scene";
import type { CreateScene } from "./stage";

// Murmuration: thousands of folded darts that fly as one flock. Nothing keeps
// track of the birds. Each one's place is worked out from the time alone, on
// the graphics card: they all follow one path, each a little later than the
// one before, and the flock swells, thins and turns over along the way. Three
// small flocks cross the rest of the sky. The land below is in dusk.ts.

const VERTEX = /* glsl */ `
in vec3 aCorner; // side (-1 or 1), and which corner of the wing
in vec4 aSeed;
out vec3 vColor;
out float vAlpha;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform float uDark;

vec3 path(float t) {
  return vec3(
    17.0 * sin(t * 0.17) + 8.0 * sin(t * 0.39 + 1.3),
    5.5 * sin(t * 0.29 + 0.7) + 3.0 * sin(t * 0.61),
    6.0 * cos(t * 0.23 + 0.4) - 2.0
  );
}

/** The small flocks: each circles in a part of the sky of its own, far off. */
vec3 smallPath(float t, float flock) {
  float own = flock * 2.1;
  vec3 middle = flock < 1.5 ? vec3(-19.0, -6.0, -12.0)
    : flock < 2.5 ? vec3(20.0, 8.0, -16.0) : vec3(4.0, -11.0, -20.0);
  return middle + vec3(
    11.0 * sin(t * 0.15 + own) + 3.0 * sin(t * 0.37),
    3.4 * sin(t * 0.24 + own * 1.7),
    5.0 * cos(t * 0.19 + own)
  );
}

/** Where a bird is at a moment. */
vec3 bird(float time) {
  // Six in ten fly in the large flock (0), the others in three small ones.
  float flock = aSeed.w < 0.61 ? 0.0 : 1.0 + floor((aSeed.w - 0.61) / 0.13);
  float second = min(flock, 1.0);
  float along = aSeed.x;
  float late = along * mix(10.0, 7.0, second);
  float t = time - late * mix(1.0, 0.6, second) + flock * 12.0;

  // The flock is a sheet, a few birds thick, that ripples and folds over
  // itself. Where it folds the birds stand close: that is the dark band that
  // runs through a real murmuration.
  float body = pow(sin(3.14159 * pow(along, 0.8)), 0.55) * mix(1.0, 0.5, second);
  float across = (aSeed.y * 2.0 - 1.0);
  across *= 0.55 + 0.45 * abs(across);
  float wave = across * 2.6 + late * 1.1 - time * 0.7;
  vec3 around = vec3(
    3.6 * sin(late * 1.1 + across * 1.5 + time * 0.4),
    across * (11.0 + 3.0 * sin(late * 0.8 - time * 0.5)),
    4.2 * sin(wave) + 1.8 * sin(wave * 1.9 + 1.0)
  );
  around += (vec3(aSeed.z, fract(aSeed.z * 31.0), fract(aSeed.z * 57.0)) - 0.5) * 2.6;
  around *= body;
  around.yz *= turn(late * 0.42 + time * 0.23 + flock * 2.0);
  around.xy *= turn(0.5 * sin(time * 0.19 + late * 0.3));
  // And every bird has a will of its own.
  around += 0.25 * sin(vec3(1.7, 2.1, 1.3) * time + aSeed.xyz * 40.0);

  // On a narrow screen the way is shorter and the flock a little smaller.
  float room = min(1.0, uScreen.x * 0.55 + 0.12);
  vec3 way = flock < 0.5 ? path(t) : smallPath(t, flock);
  vec3 place = way * vec3(room, 1.0, 1.0) + around * (0.45 + 0.55 * room);
  place.y += uScroll * 0.8;

  // The flock parts around the pointer.
  vec2 hand = handAt(-uView.z);
  vec2 away = place.xy - hand;
  float near = exp(-dot(away, away) / 34.0) * uPointer.z;
  place.xy += normalize(away + 0.001) * near * 5.5;
  place.z += near * 4.0;
  return place;
}

void main() {
  // Ten seconds on: a page opens with the flock in full view.
  float now = uTime + 10.0;
  vec3 here = bird(now);
  vec3 next = bird(now + 0.06);
  vec3 later = bird(now + 0.3);
  vec3 ahead = normalize(next - here);
  // It leans into its turns, like anything that flies.
  vec3 pull = normalize(later - next) - ahead;
  vec3 up = normalize(vec3(0.0, 1.0, 0.0) + pull * 2.6);
  vec3 right = normalize(cross(ahead, up));
  up = cross(right, ahead);

  float beat = sin(uTime * (7.0 + aSeed.y * 3.0) + aSeed.z * 40.0);
  float glide = smoothstep(-0.3, 0.5, sin(uTime * 0.8 + aSeed.x * 7.0));
  float lift = 0.42 + 0.5 * beat * glide;
  vec3 wing = vec3(aCorner.x * 0.78, lift, -0.62);
  vec3 corner = aCorner.y > 0.5 ? wing : vec3(0.0, 0.0, mix(1.0, -0.5, aCorner.z));

  float size = mix(0.27, 0.5, fract(aSeed.w * 13.0) * fract(aSeed.w * 13.0));
  // On a small picture a bird would be less than a pixel.
  size *= clamp(480.0 / uScreen.w, 1.0, 2.8);
  vec3 place = here + (right * corner.x + up * corner.y + ahead * corner.z) * size;
  vec3 seen = toCamera(place);
  gl_Position = toScreen(seen);

  // Light from above, on the side of the wing that faces it.
  vec3 flat_ = normalize(cross(wing - vec3(0.0, 0.0, 1.0), vec3(0.0, 0.0, -1.0)));
  vec3 facing = normalize(right * flat_.x + up * flat_.y + ahead * flat_.z);
  float light = abs(dot(facing, normalize(vec3(-0.45, 0.8, 0.4))));
  float depth = smoothstep(uView.z + 20.0, uView.z - 12.0, -seen.z);
  float along = aSeed.x;
  float hue = 0.5 + 0.5 * sin(here.x * 0.09 + here.y * 0.13 + uTime * 0.12);
  vColor = mix(mix(uA, uB, hue), uC, along * 0.7);
  vColor = mix(vColor, vec3(uDark), uDark * pow(light, 5.0) * 0.1);
  vAlpha = mix(0.2, 0.95, light * light) * mix(0.2, 1.0, depth);
}
`;

const FRAGMENT = /* glsl */ `
in vec3 vColor;
in float vAlpha;
void main() {
  color = ink(vColor, vAlpha * 0.1);
}
`;

/** Two triangles that share the spine: nose, tail, wing tip. */
const DART = new Float32Array(
  [-1, 1].flatMap((side) => [side, 0, 0, side, 0, 1, side, 1, 0]),
);

export const fps = 60;
export const copyright = `Murmuration ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) =>
  createLayers(
    canvas,
    [
      ...duskLayers(narrow),
      {
        vertex: VERTEX,
        fragment: FRAGMENT,
        shape: { name: "aCorner", size: 3, data: DART },
        copies: {
          name: "aSeed",
          size: 4,
          data: seeds(narrow ? 1600 : 5200, 4),
        },
        mode: "triangles",
      },
    ],
    { distance: 34, sway: 0.1, travel: 0.7, level: 1 },
  );
