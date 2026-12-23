import { icons } from "lucide-react";
import dynamicIconImports from "lucide-react/dynamicIconImports";
import { describe, expect, it } from "vitest";
import {
  iconLabel,
  iconName,
  loadIconLibrary,
  searchIcons,
} from "@/lib/icons/library";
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

  it("finds icons by name first, then by meaning", async () => {
    const library = await loadIconLibrary();
    const names = (query: string) =>
      searchIcons(library, query).map((icon) => icon.name);
    expect(names("shopping cart")[0]).toBe("shopping-cart");
    expect(names("Mail")[0]).toBe("mail");
    expect(names("delete")).toContain("trash");
    // A name the icon used to have.
    expect(names("trash-2")).toContain("trash");
    expect(names("home")).toContain("house");
    expect(names("edit")).toContain("pencil");
    expect(names("email")).toContain("mail-check");
    expect(names("zzzz")).toEqual([]);
    expect(names("")).toHaveLength(library.length);
    expect(iconLabel("trash-2")).toBe("Trash 2");
  });
});
