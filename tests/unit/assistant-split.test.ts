import { describe, expect, it } from "vitest";
import { htmlToBlocks } from "@/server/modules/assistant/html-to-blocks";
import {
  cutBlock,
  MAX_PASSAGE,
  splitSections,
} from "@/server/modules/assistant/split";

const texts = (html: string) => htmlToBlocks(html).map((block) => block.text);

describe("htmlToBlocks", () => {
  it("keeps the shape of lists, code and headings", () => {
    expect(
      texts(
        '<h2 id="a">Why <em>so</em></h2><p>One<br>two</p><ul><li><p>First</p><ol start="1"><li><p>Inner</p></li></ol></li><li><p>Second</p></li></ul><pre tabindex="0"><code class="language-ts">if (a &lt; b) {\n  <span class="hljs-x">run</span>();\n}</code></pre>',
      ),
    ).toEqual([
      "## Why so",
      "One two",
      "- First\n  1. Inner\n- Second",
      "```ts\nif (a < b) {\n  run();\n}\n```",
    ]);
  });

  it("names the columns in every row of a table", () => {
    expect(
      texts(
        "<table><tbody><tr><th><p>Tool</p></th><th><p>Price</p></th></tr><tr><td><p>n8n</p></td><td><p>20</p></td></tr></tbody></table>",
      ),
    ).toEqual(["- Tool: n8n; Price: 20"]);
  });

  it("reads what a picture shows and drops where links go", () => {
    expect(
      texts(
        '<figure data-kind="mediaImage"><img src="/media/a.png" alt="A map"></figure><div class="callout"><p>See <a href="https://evil.example">this</a>.</p></div>',
      ),
    ).toEqual(["(Picture: A map)", "See this."]);
  });

  it("gives the h2 its id, to link to", () => {
    expect(htmlToBlocks('<h2 id="x">X</h2>')[0]?.heading).toEqual({
      level: 2,
      title: "X",
      id: "x",
    });
  });
});

describe("splitSections", () => {
  const section = (blocks: string[]) => ({ heading: "T", url: "/t", blocks });

  it("keeps a short section whole", () => {
    expect(splitSections([section(["One.", "Two."])])).toEqual([
      { heading: "T", url: "/t", content: "One.\n\nTwo." },
    ]);
  });

  it("cuts a long one between its blocks, within the limit, losing nothing", () => {
    const blocks = Array.from({ length: 12 }, (_, i) =>
      `Block ${i} `.repeat(40).trim(),
    );
    const passages = splitSections([section(blocks)]);
    expect(passages.length).toBeGreaterThan(1);
    for (const { content } of passages)
      expect(content.length).toBeLessThanOrEqual(MAX_PASSAGE);
    expect(passages.map((p) => p.content).join("\n\n")).toBe(
      blocks.join("\n\n"),
    );
  });

  it("never leaves a heading behind, away from its text", () => {
    const passages = splitSections([
      section(["a ".repeat(700).trim(), "### Next", "b ".repeat(300).trim()]),
    ]);
    expect(passages[1]?.content).toMatch(/^### Next\n\nb/);
  });

  it("has nothing to say about a heading without text", () => {
    expect(splitSections([section(["### Alone"]), section([])])).toEqual([]);
  });
});

describe("cutBlock", () => {
  it("cuts at sentence ends, also Bengali ones", () => {
    const sentence = "আমি একজন সফটওয়্যার ইঞ্জিনিয়ার। ";
    const parts = cutBlock(sentence.repeat(20).trim(), 200);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(part).toMatch(/।$/);
  });

  it("closes and opens the fence of code it cuts", () => {
    const parts = cutBlock(
      `\`\`\`ts\n${"const a = 1;\n".repeat(30)}\`\`\``,
      150,
    );
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      expect(part).toMatch(/^```ts\n[\s\S]*\n```$/);
      expect(part.length).toBeLessThanOrEqual(150);
    }
  });

  it("cuts even a wall without any space", () => {
    expect(cutBlock("x".repeat(500), 200).map((p) => p.length)).toEqual([
      200, 200, 100,
    ]);
  });
});
