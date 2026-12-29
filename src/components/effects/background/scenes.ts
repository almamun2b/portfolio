import type { Background } from "@/lib/backgrounds";
import type { SceneModule } from "./stage";

/** Each scene is a file of its own, so a page loads only the one it shows. */
const LOADERS: Record<Background, () => Promise<SceneModule>> = {
  constellation: () => import("./constellation/scene"),
  "constellation-2": () => import("./constellation-2/scene"),
  murmuration: () => import("./murmuration"),
  loom: () => import("./loom"),
  orrery: () => import("./orrery"),
  "glass-web": () => import("./glass-web"),
  "code-web": () => import("./code-web"),
  "dot-cube": () => import("./dot-cube"),
  "solar-system": () => import("./solar-system/scene"),
};

const loading = new Map<Background, Promise<SceneModule | null>>();

/** The scene's code, asked for once. Null when it can't be loaded. */
export function loadScene(id: Background): Promise<SceneModule | null> {
  let scene = loading.get(id);
  if (!scene) {
    scene = LOADERS[id]().catch(() => {
      loading.delete(id); // Offline for a moment: the next visit asks again.
      return null;
    });
    loading.set(id, scene);
  }
  return scene;
}
