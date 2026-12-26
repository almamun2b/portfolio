import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { activePalette, themeBackgrounds } from "@/lib/brand-colors";
import { contrast, READABLE } from "@/lib/color/contrast";
import { COLOR_NAMES } from "@/lib/rich-text/colors";

// Every saved colour system in src/styles/color-systems must be safe to apply:
// the same token set in both themes, and WCAG AA for every text pair.

interface Palette {
  name: string;
  shared: Record<string, string>;
  dark: Record<string, string>;
  light: Record<string, string>;
  raw: { buttonFrom: string; buttonTo: string };
}

const dir = path.resolve(import.meta.dirname, "../../src/styles/color-systems");
const palettes = readdirSync(dir)
  .filter((file) => file.endsWith(".json"))
  .map(
    (file) => JSON.parse(readFileSync(path.join(dir, file), "utf8")) as Palette,
  );

const TEXT_TOKENS = [
  "--foreground",
  "--muted-foreground",
  "--primary-strong",
  "--secondary-strong",
  "--accent-strong",
  "--success",
  "--warning",
  "--error",
];

it("finds the saved palettes", () => {
  expect(palettes.length).toBeGreaterThanOrEqual(5);
});

it("keeps the editor's text colours readable in both themes", () => {
  const css = readFileSync(
    path.resolve(import.meta.dirname, "../../src/app/globals.css"),
    "utf8",
  );
  const value = (token: string, theme: "dark" | "light") => {
    const [dark, light] = [
      ...css.matchAll(new RegExp(`${token}: (#[\\da-f]{6});`, "g")),
    ].map((match) => match[1]);
    return (theme === "dark" ? dark : light) ?? "";
  };
  const active = palettes.find((p) => p.name === activePalette);
  for (const theme of ["dark", "light"] as const) {
    const foreground = active?.[theme]["--foreground"] ?? "";
    for (const name of COLOR_NAMES) {
      const ink = value(`--ink-${name}`, theme);
      const mark = value(`--mark-${name}`, theme);
      expect(
        contrast(ink, themeBackgrounds[theme]),
        `--ink-${name}, ${theme}`,
      ).toBeGreaterThanOrEqual(READABLE);
      expect(
        contrast(foreground, mark),
        `--mark-${name}, ${theme}`,
      ).toBeGreaterThanOrEqual(READABLE);
    }
  }
});

it("applies the active palette's tokens in globals.css", () => {
  const css = readFileSync(
    path.resolve(import.meta.dirname, "../../src/app/globals.css"),
    "utf8",
  );
  const block = (start: string) => {
    const from = css.indexOf(start);
    return css
      .slice(from, css.indexOf("\n}\n", from))
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\s+/g, " ")
      .replace(/\( /g, "(")
      .replace(/ \)/g, ")");
  };
  const active = palettes.find((p) => p.name === activePalette);
  expect(
    active,
    `src/styles/color-systems/${activePalette}.json`,
  ).toBeDefined();
  if (!active) return;
  const dark = block(":root,\n.dark {");
  const light = block(".light {");
  for (const [token, value] of Object.entries({
    ...active.dark,
    ...active.shared,
  })) {
    expect(dark).toContain(`${token}: ${value};`);
  }
  for (const [token, value] of Object.entries(active.light)) {
    expect(light).toContain(`${token}: ${value};`);
  }
});

describe.each(palettes)("$name", (palette) => {
  it("defines the same tokens in dark and light", () => {
    expect(Object.keys(palette.light).sort()).toEqual(
      Object.keys(palette.dark).sort(),
    );
  });

  it("keeps white text ≥ 4.5:1 on both button stops", () => {
    for (const stop of [palette.raw.buttonFrom, palette.raw.buttonTo]) {
      expect(contrast("#ffffff", stop)).toBeGreaterThanOrEqual(4.5);
    }
    for (const theme of [palette.dark, palette.light]) {
      expect(theme["--gradient-button"]).toContain(palette.raw.buttonFrom);
      expect(theme["--gradient-button"]).toContain(palette.raw.buttonTo);
    }
  });

  it.each(["dark", "light"] as const)(
    "keeps %s text tokens ≥ 4.5:1 on the background",
    (name) => {
      const theme = palette[name];
      const background = theme["--background"] ?? "";
      for (const token of TEXT_TOKENS) {
        const ratio = contrast(theme[token] ?? "", background);
        expect(ratio, `${token} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
      // --primary is for fills, borders, and icons: non-text needs 3:1.
      expect(
        contrast(theme["--primary"] ?? "", background),
      ).toBeGreaterThanOrEqual(3);
    },
  );
});
