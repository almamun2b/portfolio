import { describe, expect, it } from "vitest";
import { formatAnswer } from "@/lib/assistant/format-answer";

const sources = [
  { n: 4, title: "Hub", url: "/projects/hub" },
  { n: 7, title: "About", url: "/about" },
];

describe("formatAnswer", () => {
  it("makes paragraphs and lists, numbered over the whole answer", () => {
    const { blocks, links } = formatAnswer(
      "He built two [7]:\n\n- **Hub**, a workspace [4]\n- A shop [7]\n\nAsk more.",
      sources,
    );
    expect(blocks.map((block) => block.kind)).toEqual([
      "text",
      "bullets",
      "text",
    ]);
    expect(blocks[1]?.lines).toEqual([
      ["Hub, a workspace", [links[1]]],
      ["A shop", [links[0]]],
    ]);
    expect(links.map((link) => link.url)).toEqual(["/about", "/projects/hub"]);
  });

  it("keeps a numbered list together over empty lines", () => {
    const { blocks } = formatAnswer("1. One\n\n2. Two\n   more\n3) Three", []);
    expect(blocks).toEqual([
      { kind: "numbers", lines: [["One"], ["Two", " ", "more"], ["Three"]] },
    ]);
  });

  it("leaves HTML and links as the text they are", () => {
    const text = '<img src=x onerror="alert(1)"> [a](https://evil.example)';
    expect(formatAnswer(text, sources).blocks).toEqual([
      { kind: "text", lines: [[text]] },
    ]);
  });

  it("does not take a year or a price for a list", () => {
    expect(formatAnswer("2024 was busy.\n3.5 years", []).blocks).toHaveLength(
      2,
    );
    expect(formatAnswer("3.5 years", []).blocks[0]?.kind).toBe("text");
  });
});
