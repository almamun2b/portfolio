import { describe, expect, it } from "vitest";
import {
  BACKGROUND_INFO,
  BACKGROUNDS,
  DEFAULT_BACKGROUND,
  isBackground,
} from "@/lib/backgrounds";
import {
  backgroundSchema,
  updateBackgroundSchema,
} from "@/lib/schemas/settings";
import { CACHE_TAGS } from "@/server/core/cache";
import { settingsTags } from "@/server/modules/settings/settings.constants";

describe("background setting", () => {
  it("is the constellation until an admin chooses", () => {
    expect(DEFAULT_BACKGROUND).toBe("constellation");
    expect(backgroundSchema.parse(undefined)).toBe("constellation");
  });

  it("falls back when the stored one no longer exists", () => {
    expect(backgroundSchema.parse("a-scene-of-last-year")).toBe(
      DEFAULT_BACKGROUND,
    );
  });

  it("accepts every background of the list, and nothing else", () => {
    for (const background of BACKGROUNDS)
      expect(updateBackgroundSchema.parse({ background })).toEqual({
        background,
      });
    expect(updateBackgroundSchema.safeParse({ background: "x" }).success).toBe(
      false,
    );
    expect(updateBackgroundSchema.safeParse({}).success).toBe(false);
    expect(isBackground(undefined)).toBe(false);
  });

  it("names and describes each one for the settings page", () => {
    for (const id of BACKGROUNDS) {
      expect(BACKGROUND_INFO[id].label).not.toBe("");
      expect(BACKGROUND_INFO[id].description).not.toBe("");
    }
  });

  it("refreshes the public pages and the audit trail", () => {
    expect(settingsTags.updateBackground()).toEqual([
      CACHE_TAGS.SETTINGS,
      CACHE_TAGS.AUDIT,
    ]);
  });
});
