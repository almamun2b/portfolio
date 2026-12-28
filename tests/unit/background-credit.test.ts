import { describe, expect, it } from "vitest";
import { loadScene } from "@/components/effects/background/scenes";
import { BACKGROUND_INFO, BACKGROUNDS } from "@/lib/backgrounds";

describe("the credit of the moving backgrounds", () => {
  it.each(BACKGROUNDS)(
    "%s carries its name, the owner and the site",
    async (id) => {
      const scene = await loadScene(id);
      expect(scene?.copyright).toBe(
        `${BACKGROUND_INFO[id].label} ${__CREDIT__}`,
      );
    },
  );
});
