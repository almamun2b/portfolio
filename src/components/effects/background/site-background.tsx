"use client";

import { useSyncExternalStore } from "react";
import { isBackground, type Background } from "@/lib/backgrounds";
import { SceneCanvas } from "./scene-canvas";
import { loadScene } from "./scenes";

const saveData = () => {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  return connection?.saveData === true;
};

// The owner wants the background as early as possible, so the scene is on its
// way as soon as this file runs, before React has reached the canvas. Which
// one it is stands in the page's HTML.
if (typeof document !== "undefined" && !saveData()) {
  const id =
    document.querySelector<HTMLElement>("canvas[data-scene]")?.dataset.scene;
  if (isBackground(id)) void loadScene(id);
}

const never = () => () => undefined;

/**
 * The moving background behind every public page, the one chosen in the admin's
 * settings. The page's CSS glows are what is left without it: on Save-Data,
 * and where WebGL is missing. It stands still under reduced motion and "Pause
 * animations", and stops in hidden tabs.
 */
export function SiteBackground({ scene }: { scene: Background }) {
  const none = useSyncExternalStore(never, saveData, () => false);
  if (none) return null;
  return (
    <SceneCanvas key={scene} scene={scene} className="fixed inset-0 -z-10" />
  );
}
