"use client";

import { useEffect, useRef } from "react";

/** How long a visitor who does nothing waits for the background. */
const CALM_MS = 5000;
const SIGNS = ["pointermove", "pointerdown", "keydown", "scroll"] as const;

/**
 * Runs `start` once the page has loaded and the visitor moves, or after a few
 * seconds, and then only in an idle moment. Compiling the scene takes 300 to
 * 400 ms on a phone, during which a press would get no answer (measured with
 * Lighthouse: three quarters of the page's blocking time).
 */
function whenSettled(start: () => void): () => void {
  let timer = 0;
  let idle = 0;
  const stop = () => {
    window.clearTimeout(timer);
    window.removeEventListener("load", watch);
    for (const sign of SIGNS) window.removeEventListener(sign, go);
  };
  const go = () => {
    stop();
    // Safari has no requestIdleCallback.
    if ("requestIdleCallback" in window)
      idle = window.requestIdleCallback(start, { timeout: 2000 });
    else timer = setTimeout(start, 200) as unknown as number;
  };
  const watch = () => {
    timer = window.setTimeout(go, CALM_MS);
    for (const sign of SIGNS)
      window.addEventListener(sign, go, { passive: true });
  };
  if (document.readyState === "complete") watch();
  else window.addEventListener("load", watch, { once: true });
  return () => {
    stop();
    if (idle) window.cancelIdleCallback(idle);
  };
}

/**
 * Fixed, full-screen constellation behind the page (ported from uniqtrix).
 * Three.js is loaded last (whenSettled), so it never competes with the page
 * itself, and is skipped entirely on Save-Data. The page's CSS
 * glows remain as the fallback when WebGL is unavailable. It renders at
 * 30 fps and stops under reduced motion, "Pause animations", and hidden tabs.
 */
export function ConstellationBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (connection?.saveData) return;

    let dispose: (() => void) | undefined;
    let cancelled = false;
    const start = () => {
      void import("./scene").then(({ createConstellation }) => {
        if (cancelled) return;
        dispose = createConstellation(canvas);
        if (dispose) canvas.dataset.ready = "";
      });
    };
    const stopWaiting = whenSettled(start);

    return () => {
      cancelled = true;
      stopWaiting();
      dispose?.();
      delete canvas.dataset.ready;
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 size-full opacity-0 transition-opacity duration-[1.6s] data-ready:opacity-scene"
    />
  );
}
