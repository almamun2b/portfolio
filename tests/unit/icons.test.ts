import { icons } from "lucide-react";
import dynamicIconImports from "lucide-react/dynamicIconImports";
import { describe, expect, it } from "vitest";
import { iconName } from "@/lib/icons/library";
import words from "@/lib/icons/search-words.json";

describe("icon library", () => {
  it("gives every icon the name Lucide itself uses", () => {
    const names = Object.keys(icons).map(iconName);
    expect(names.filter((name) => !(name in dynamicIconImports))).toEqual([]);
    expect(new Set(names).size).toBe(names.length);
  });

  it("has search words only for icons that exist", () => {
    const names = new Set(Object.keys(icons).map(iconName));
    expect(Object.keys(words).filter((name) => !names.has(name))).toEqual([]);
  });
});
