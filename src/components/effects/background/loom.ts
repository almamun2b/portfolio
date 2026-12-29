// © Md Abdul Mamun

import { band, createLayers } from "./gl-scene";
import type { CreateScene } from "./stage";

// Light loom: three sheets of fine threads that twist through each other.
// Where a sheet turns edge-on its threads gather into a bright fold, and
// beads of light run along single threads.

const VERTEX = /* glsl */ `
in vec2 aAlong; // from 0 to 1 along the thread, and which edge
in vec3 aThread; // place in the sheet (-1 to 1), sheet, chance
out float vEdge;
out float vAlong;
out float vDepth;
out float vFold;
flat out vec3 vThread;

vec3 thread(float s) {
  float u = aThread.x;
  float sheet = aThread.y;
  float x = (s * 2.0 - 1.0) * 30.0 * max(0.55, uScreen.x / 1.7);
  float t = uTime * 0.16 + sheet * 2.4;
  float twist = x * (0.085 + sheet * 0.018) + t * 1.3 + sin(x * 0.05 - t) * 1.1;
  float wide = 5.2 + 2.0 * sin(x * 0.07 + t * 0.9);
  vec3 p;
  p.x = x;
  p.y = 5.2 * sin(x * 0.075 + t * 1.1) + 2.4 * sin(x * 0.16 - t * 0.8 + sheet)
      + (sheet - 1.0) * 5.2 + cos(twist) * u * wide;
  p.z = 4.0 * sin(x * 0.06 - t * 0.7) + sin(twist) * u * wide - sheet * 2.0;
  // Threads are never quite even.
  p.y += 0.22 * sin(x * 0.5 + u * 9.0 + uTime * 0.5);
  p.y += uScroll * (0.6 + sheet * 0.5);

  // The pointer plucks the threads it touches.
  vec2 hand = handAt(-uView.z);
  vec2 away = p.xy - hand;
  float near = exp(-dot(away, away) / 22.0) * uPointer.z;
  p.y += near * (sign(away.y) * 1.3 + 0.35 * sin(uTime * 9.0 + u * 14.0));
  p.z += near * 2.5;
  return p;
}

void main() {
  vec3 here = toCamera(thread(aAlong.x));
  vec3 next = toCamera(thread(aAlong.x + 0.004));
  vec4 a = toScreen(here);
  vec4 b = toScreen(next);
  // Every thread is the same few pixels wide, near or far.
  vec2 way = normalize((b.xy / b.w - a.xy / a.w) * uScreen.zw);
  float wide = 1.7 * (uScreen.w < 400.0 ? 0.55 : max(1.0, uScreen.w / 1100.0));
  a.xy += vec2(-way.y, way.x) * aAlong.y * wide / uScreen.zw * a.w * 1.4;
  gl_Position = a;

  vEdge = aAlong.y;
  vAlong = aAlong.x;
  vThread = aThread;
  vDepth = smoothstep(uView.z + 11.0, uView.z - 9.0, -here.z);
  // How steeply the thread climbs: it catches light on the slopes.
  vFold = abs(way.y);
}
`;

const FRAGMENT = /* glsl */ `
in float vEdge;
in float vAlong;
in float vDepth;
in float vFold;
flat in vec3 vThread;
uniform float uTime;
void main() {
  float soft = 1.0 - vEdge * vEdge;
  float ends = smoothstep(0.0, 0.16, vAlong) * smoothstep(1.0, 0.84, vAlong);
  float selvage = 1.0 - 0.6 * smoothstep(0.55, 1.0, abs(vThread.x));

  // A bead of light with a tail, on about one thread in three.
  float speed = 0.05 + vThread.z * 0.07;
  float ran = fract(uTime * speed + vThread.z * 17.0 - vAlong);
  float bead = step(0.64, fract(vThread.z * 7.3)) * (exp(-ran * 26.0) + 0.35 * exp(-ran * 7.0));

  vec3 rgb = mix(uA, uB, smoothstep(0.1, 0.9, vAlong + vThread.x * 0.25));
  rgb = mix(rgb, uC, vThread.y * 0.4);
  rgb = mix(rgb, vec3(uDark), uDark * min(bead, 1.0) * 0.2);
  float alpha = (0.08 + 0.24 * vDepth) * (0.6 + 0.7 * vFold) * selvage + bead * (0.25 + 0.45 * vDepth);
  color = ink(rgb, min(alpha, 1.0) * soft * ends);
}
`;

const SHEETS = 3;

function threads(perSheet: number): Float32Array {
  const data = new Float32Array(SHEETS * perSheet * 3);
  for (let i = 0; i < SHEETS * perSheet; i++) {
    const place = ((i % perSheet) / (perSheet - 1)) * 2 - 1;
    const chance = (i * 0.618_034) % 1;
    data.set([place, Math.floor(i / perSheet), chance], i * 3);
  }
  return data;
}

export const fps = 60;
export const copyright = `Light loom ${__CREDIT__}`;

export const createScene: CreateScene = (canvas, { narrow }) =>
  createLayers(
    canvas,
    [
      {
        vertex: VERTEX,
        fragment: FRAGMENT,
        shape: { name: "aAlong", size: 2, data: band(narrow ? 90 : 170) },
        copies: { name: "aThread", size: 3, data: threads(narrow ? 24 : 46) },
        mode: "strip",
      },
    ],
    { distance: 30, sway: 0.12, travel: 0.7, level: 0.2 },
  );
