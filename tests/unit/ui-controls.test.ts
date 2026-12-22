import { describe, expect, it } from "vitest";
import { placeFloating } from "@/components/ui/_internal/floating";
import { nextEnabled } from "@/components/ui/_internal/use-listbox";
import {
  toggleAll,
  toggleValue,
} from "@/components/ui/_internal/use-selection";
import { snapToStep } from "@/components/ui/slider";
import { formatColor, parseColor, toHex } from "@/lib/color/convert";
import {
  clampRange,
  isDayAllowed,
  parseDay,
  parseTime,
  rangePresets,
  to24,
  toDay,
} from "@/lib/date-value";
import { checkFile, formatBytes, matchesAccept } from "@/lib/files";
import { cleanCode, pasteCode } from "@/lib/one-time-code";
import { moveItem } from "@/lib/reorder";
import { addTags } from "@/lib/tags";

// The rules behind the custom controls. The controls themselves are exercised
// in the browser (tests/e2e/ui-kit.spec.ts).

describe("placeFloating", () => {
  const viewport = { width: 1000, height: 600 };
  const panel = { width: 200, height: 150 };

  it("sits under its anchor", () => {
    const anchor = { left: 100, top: 100, width: 80, height: 40 };
    expect(
      placeFloating({
        anchor,
        panel,
        viewport,
        side: "bottom",
        align: "start",
      }),
    ).toEqual({ left: 100, top: 146, side: "bottom" });
  });

  it("flips up when there is more room above", () => {
    const anchor = { left: 100, top: 520, width: 80, height: 40 };
    const at = placeFloating({
      anchor,
      panel,
      viewport,
      side: "bottom",
      align: "start",
    });
    expect(at).toEqual({ left: 100, top: 364, side: "top" });
  });

  it("stays inside the window at the right edge", () => {
    const anchor = { left: 950, top: 100, width: 40, height: 40 };
    const at = placeFloating({
      anchor,
      panel,
      viewport,
      side: "bottom",
      align: "start",
    });
    expect(at.left).toBe(790);
  });

  it("lines up with the button's right edge when there is no room to its right", () => {
    const anchor = { left: 850, top: 100, width: 60, height: 40 };
    const at = placeFloating({
      anchor,
      panel,
      viewport,
      side: "bottom",
      align: "start",
    });
    expect(at.left + panel.width).toBe(anchor.left + anchor.width);
  });

  it("moves only as far as the window needs when neither edge fits", () => {
    const at = placeFloating({
      anchor: { left: 100, top: 100, width: 40, height: 40 },
      panel: { width: 280, height: 150 },
      viewport: { width: 320, height: 600 },
      side: "bottom",
      align: "start",
    });
    expect(at.left).toBe(32);
  });
});

describe("choosing options", () => {
  it("replaces a single value and toggles several", () => {
    expect(toggleValue(["a"], "b", { multiple: false })).toEqual(["b"]);
    expect(toggleValue(["a"], "b", { multiple: true })).toEqual(["a", "b"]);
    expect(toggleValue(["a", "b"], "a", { multiple: true })).toEqual(["b"]);
  });

  it("stops at the maximum but can still remove", () => {
    expect(toggleValue(["a", "b"], "c", { multiple: true, max: 2 })).toEqual([
      "a",
      "b",
    ]);
    expect(toggleValue(["a", "b"], "b", { multiple: true, max: 2 })).toEqual([
      "a",
    ]);
  });

  it("selects every enabled option, then clears them, keeping others", () => {
    const options = [
      { value: "a" },
      { value: "b", disabled: true },
      { value: "c" },
    ];
    expect(toggleAll(["z"], options)).toEqual(["z", "a", "c"]);
    expect(toggleAll(["z", "a", "c"], options)).toEqual(["z"]);
  });

  it("skips disabled rows and wraps round", () => {
    const rows = [{ disabled: true }, {}, {}];
    expect(nextEnabled(rows, -1, 1)).toBe(1);
    expect(nextEnabled(rows, 2, 1)).toBe(1);
    expect(nextEnabled(rows, 1, -1)).toBe(2);
    expect(nextEnabled([{ disabled: true }], -1, 1)).toBe(-1);
    expect(nextEnabled([], -1, 1)).toBe(-1);
  });
});

describe("slider steps", () => {
  it("snaps without floating-point dust", () => {
    expect(snapToStep(0.31, 0, 1, 0.1)).toBe(0.3);
    expect(snapToStep(7, 1, 10, 5)).toBe(6);
    expect(snapToStep(120, 0, 100, 5)).toBe(100);
  });
});

describe("colours", () => {
  it.each(["#8b5cf6", "#000000", "#ffffff", "#ff0000", "#0a141e", "#7f7f7f"])(
    "keeps %s through every format",
    (hex) => {
      const color = parseColor(hex);
      if (!color) throw new Error(`${hex} did not parse`);
      expect(toHex(color)).toBe(hex);
      const rgb = parseColor(formatColor(color, "rgb"));
      expect(rgb && toHex(rgb)).toBe(hex);
    },
  );

  it("reads short hex, alpha, and both comma and space syntax", () => {
    const hex = (text: string) => {
      const color = parseColor(text);
      return color && toHex(color);
    };
    expect(hex("#f00")).toBe("#ff0000");
    expect(hex("ff000080")).toBe("#ff000080");
    expect(hex("rgb(255, 0, 0)")).toBe("#ff0000");
    expect(hex("rgba(255, 0, 0, 0.5)")).toBe("#ff000080");
    expect(hex("hsl(120 100% 50%)")).toBe("#00ff00");
    expect(hex("hsl(240deg 100% 50% / 50%)")).toBe("#0000ff80");
  });

  it("writes hsl", () => {
    const green = parseColor("#00ff00");
    expect(green && formatColor(green, "hsl")).toBe("hsl(120 100% 50%)");
  });

  it.each(["", "#12", "#ggg", "red", "rgb(300 0 0)", "rgb(1 2)"])(
    "rejects %j",
    (text) => {
      expect(parseColor(text)).toBeNull();
    },
  );
});

describe("dates", () => {
  it("round-trips a day and rejects impossible ones", () => {
    const leap = parseDay("2028-02-29");
    expect(leap && toDay(leap)).toBe("2028-02-29");
    expect(parseDay("2027-02-29")).toBeUndefined();
    expect(parseDay("29/02/2028")).toBeUndefined();
  });

  it("applies min and max to days, both included", () => {
    const limits = { min: "2026-03-01", max: "2026-03-31" };
    expect(isDayAllowed("2026-03-01", limits)).toBe(true);
    expect(isDayAllowed("2026-03-31", limits)).toBe(true);
    expect(isDayAllowed("2026-04-01", limits)).toBe(false);
  });

  it("cuts a range to the limits, or drops it", () => {
    const range = { from: "2026-03-10", to: "2026-04-10" };
    expect(clampRange(range, { max: "2026-03-31" })).toEqual({
      from: "2026-03-10",
      to: "2026-03-31",
    });
    expect(clampRange(range, { min: "2026-05-01" })).toBeNull();
  });

  it("builds presets across a year end", () => {
    const presets = new Map(
      rangePresets(new Date(2026, 0, 3)).map((p) => [p.label, p.range]),
    );
    expect(presets.get("Last 7 days")).toEqual({
      from: "2025-12-28",
      to: "2026-01-03",
    });
    expect(presets.get("Last month")).toEqual({
      from: "2025-12-01",
      to: "2025-12-31",
    });
  });

  it("handles noon and midnight on a 12-hour clock", () => {
    expect(to24(12, false)).toBe(0);
    expect(to24(12, true)).toBe(12);
    expect(to24(1, true)).toBe(13);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("09:05")).toEqual({ hour: 9, minute: 5 });
  });
});

describe("files", () => {
  const pdf = { name: "Plan.PDF", type: "application/pdf", size: 2_400_000 };

  it("matches extensions, types and wildcards like a file dialog", () => {
    expect(matchesAccept(pdf, ".pdf")).toBe(true);
    expect(matchesAccept(pdf, "image/*, application/pdf")).toBe(true);
    expect(matchesAccept(pdf, "image/*")).toBe(false);
    expect(matchesAccept(pdf, undefined)).toBe(true);
  });

  it("says why a file is refused", () => {
    expect(checkFile(pdf, { accept: "image/*" })).toMatch(/type/);
    expect(checkFile(pdf, { maxSize: 1_000_000 })).toBe(
      "Too large: 2.4 MB. The limit is 1 MB.",
    );
    expect(checkFile({ ...pdf, size: 0 }, {})).toMatch(/empty/);
    expect(checkFile(pdf, { accept: ".pdf", maxSize: 3_000_000 })).toBeNull();
  });

  it("formats sizes", () => {
    expect(formatBytes(999)).toBe("999 B");
    expect(formatBytes(1000)).toBe("1 KB");
    expect(formatBytes(999_900)).toBe("1 MB");
    expect(formatBytes(15_400_000)).toBe("15 MB");
  });
});

describe("lists and tags", () => {
  it("moves an item both ways and ignores bad positions", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b"], 5, 0)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 0, 9)).toEqual(["a", "b"]);
  });

  it("splits a pasted list and explains what was left out", () => {
    const result = addTags(["React"], "react, Next.js\n Node  js ;x", {
      max: 3,
    });
    expect(result.tags).toEqual(["React", "Next.js", "Node js"]);
    expect(result.message).toBe(
      "Already added: react. You can add at most 3 tags.",
    );
  });
});

describe("a one-time code", () => {
  const six = { length: 6 };

  it("takes the digits out of whatever was pasted", () => {
    expect(cleanCode("123 456", six)).toBe("123456");
    expect(cleanCode("Your code is 123-456.", six)).toBe("123456");
    expect(cleanCode("12345678", six)).toBe("123456");
    expect(cleanCode("ab-12", { length: 4, letters: true })).toBe("AB12");
  });

  it("fills every box with a whole code, wherever it is pasted", () => {
    expect(pasteCode("", "123456", 0, six)).toBe("123456");
    expect(pasteCode("999", "123456", 3, six)).toBe("123456");
  });

  it("fills from the chosen box with a part of one", () => {
    expect(pasteCode("1234", "99", 1, six)).toBe("1994");
    expect(pasteCode("12345", "99", 5, six)).toBe("123459");
    expect(pasteCode("12", "none", 0, six)).toBe("12");
  });
});
