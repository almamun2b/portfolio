import type { Editor } from "@tiptap/core";
import { Schema } from "@tiptap/pm/model";
import { EditorState } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";

import { changeCase } from "@/components/ui/rich-text/change-case";
import { blockCommands } from "@/components/ui/rich-text/commands";
import { findMatches } from "@/components/ui/rich-text/find-replace";
import { toHref } from "@/components/ui/rich-text/link";
import { mediaTarget } from "@/components/ui/rich-text/replace-media";
import {
  buildTools,
  type ToolContext,
  type ToolItem,
} from "@/components/ui/rich-text/toolbar-items";
import type { EditorFlags } from "@/components/ui/rich-text/use-editor-flags";
import { splitTools } from "@/components/ui/rich-text/use-toolbar-overflow";
import { themeBackgrounds } from "@/lib/brand-colors";
import { checkA11y } from "@/lib/rich-text/a11y";
import { colorOf, hardToRead } from "@/lib/rich-text/colors";
import { formatHtml } from "@/lib/rich-text/format-html";
import { codeOf, loadSymbols, searchSymbols } from "@/lib/symbols/symbols";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { content: "inline*", group: "block" },
    heading: {
      content: "inline*",
      group: "block",
      attrs: { level: { default: 2 } },
    },
    mediaImage: {
      group: "block",
      attrs: { src: { default: "" }, alt: { default: "" } },
    },
    table: { content: "tableRow+", group: "block" },
    tableRow: { content: "(tableCell | tableHeader)+" },
    tableCell: { content: "block+" },
    tableHeader: { content: "block+" },
    text: { group: "inline" },
  },
  marks: {
    bold: {},
    link: { attrs: { href: {} } },
    textStyle: { attrs: { color: { default: null } } },
  },
});
const p = (...content: object[]) => ({ type: "paragraph", content });
const t = (text: string, ...marks: object[]) => ({ type: "text", text, marks });
const doc = (...content: object[]) =>
  schema.nodeFromJSON({ type: "doc", content });
const bold = { type: "bold" };

describe("the tools of the editor", () => {
  const flags = {
    block: "paragraph",
    side: null,
    lineHeight: null,
    list: null,
    listStyle: null,
    codeLanguage: null,
  } as unknown as EditorFlags;
  const context = {
    editor: { state: EditorState.create({ schema }) } as unknown as Editor,
    flags,
    commands: blockCommands(undefined, () => undefined),
    ink: "var(--ink-red)",
    mark: null,
    side: "center",
    canPreview: true,
    full: false,
    finding: false,
    spelling: true,
  } as unknown as ToolContext;
  const tools = buildTools(context);
  const names = (list: ToolItem[]) =>
    list.flatMap((tool) => [
      tool.label,
      ...(tool.options?.list.map((option) => option.label) ?? []),
    ]);

  // The block type, font and font size have controls of their own.
  const EVERY_TOOL = [
    // Before the bar was grouped.
    ...["Undo", "Redo", "Bold", "Italic", "Underline", "Strikethrough"],
    ...["Highlight", "Inline code", "Code block", "Quote"],
    ...["Subscript", "Superscript", "Move block up", "Move block down"],
    ...["Align left", "Align center", "Align right"],
    ...["Bulleted list", "Numbered list", "Checklist"],
    ...["Link", "Image", "Video", "Table", "Callout", "Divider"],
    ...["Image from URL", "Video from URL", "Audio from URL"],
    // Added with the groups.
    ...["Text colour", "Justify", "Line height", "Clear formatting"],
    ...["Decrease indent", "Increase indent"],
    ...["Special character", "Emoji", "Copy formatting", "Change case"],
    ...["Left to right", "Right to left", "Find and replace", "Source code"],
    ...["Preview", "Full screen", "Accessibility check", "Spell check"],
  ];

  it.each([300, 343, 700, 1092, 2000])(
    "loses none of them at %ipx",
    (width) => {
      const { shown, end, hidden } = splitTools(tools, width);
      const all = [...shown, ...end, ...hidden];
      expect(new Set(all).size).toBe(tools.length);
      expect(all).toHaveLength(tools.length);
      expect(names(all)).toEqual(expect.arrayContaining(EVERY_TOOL));
      for (const pinned of ["Bold", "Italic", "Link"])
        expect(names(shown)).toContain(pinned);
    },
  );

  it("gives every tool and choice an id of its own", () => {
    const ids = tools.flatMap((tool) => [
      tool.id,
      ...(tool.options?.list.map((option) => option.id) ?? []),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every shortcut to one tool only", () => {
    const keys = tools
      .flatMap((tool) => [tool, ...(tool.options?.list ?? [])])
      .flatMap(({ shortcut }) => shortcut ?? []);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("changeCase", () => {
  it("changes whole words, also around apostrophes", () => {
    expect(changeCase("don't STOP", "title")).toBe("Don't Stop");
    expect(changeCase("Hello", "upper")).toBe("HELLO");
    expect(changeCase("HeLLo", "lower")).toBe("hello");
  });
  it("starts sentences with a capital", () => {
    expect(changeCase("ONE. two? “three” four", "sentence")).toBe(
      "One. Two? “Three” four",
    );
  });
  it("sees a word that bold cuts in two as one word", () => {
    expect(changeCase("LLO", "title", "he")).toBe("llo");
    expect(changeCase("two", "sentence", "One. ")).toBe("Two");
  });
  it("leaves Bengali as it is", () => {
    expect(changeCase("আমার সোনার বাংলা", "title")).toBe("আমার সোনার বাংলা");
  });
});

describe("findMatches", () => {
  const article = doc(
    p(t("A Cat, a con"), t("ca", bold), t("t")),
    p(t("আমার আমারও a.b")),
  );
  const find = (text: string, matchCase = false, wholeWord = false) =>
    findMatches(article, { text, matchCase, wholeWord }).map(({ from, to }) =>
      article.textBetween(from, to),
    );
  it("finds words that bold cuts in two", () => {
    expect(find("cat")).toEqual(["Cat", "cat"]);
  });
  it("minds the case and whole words when asked", () => {
    expect(find("cat", true)).toEqual(["cat"]);
    expect(find("cat", false, true)).toEqual(["Cat"]);
    expect(find("আমার", false, true)).toEqual(["আমার"]);
  });
  it("takes special characters as they are typed", () => {
    expect(find("a.b")).toEqual(["a.b"]);
    expect(find("a.c")).toEqual([]);
    expect(find("(")).toEqual([]);
    expect(find("")).toEqual([]);
  });
});

describe("checkA11y", () => {
  const titles = (...content: object[]) =>
    checkA11y(doc(...content), themeBackgrounds).map(({ title }) => title);
  const link = { type: "link", attrs: { href: "/contact" } };
  const h = (level: number, text?: string) => ({
    type: "heading",
    attrs: { level },
    content: text ? [t(text)] : [],
  });

  it("finds nothing in a good article", () => {
    expect(
      titles(
        h(2, "Start"),
        h(3, "More"),
        h(2, "End"),
        { type: "mediaImage", attrs: { alt: "A cat" } },
        p(t("Write to "), t("the contact page", link)),
      ),
    ).toEqual([]);
  });
  it("finds pictures, headings and links that say too little", () => {
    expect(titles({ type: "mediaImage" })).toEqual([
      "Picture without a description",
    ]);
    expect(titles(h(2, "Start"), h(4, "Deep"))).toEqual([
      "Heading level skipped",
    ]);
    expect(titles(h(2))).toHaveLength(1);
    // Once, although bold cuts the link in two.
    expect(titles(p(t("click ", link), t("here", link, bold)))).toEqual([
      "Link text says too little",
    ]);
    expect(titles(p(t("এখানে", link)))).toHaveLength(1);
  });
  it("finds tables without headers and colours that are hard to read", () => {
    const table = (cell: string) => ({
      type: "table",
      content: [
        { type: "tableRow", content: [{ type: cell, content: [p(t("a"))] }] },
      ],
    });
    expect(titles(table("tableCell"))).toEqual(["Table without headers"]);
    expect(titles(table("tableHeader"))).toEqual([]);
    const color = (value: string) => ({
      type: "textStyle",
      attrs: { color: value },
    });
    expect(titles(p(t("a", color("#ffffff"))))).toHaveLength(1);
    expect(titles(p(t("a", color("var(--ink-red)"))))).toEqual([]);
  });
});

describe("mediaTarget", () => {
  it("takes a file of this site or an https address", () => {
    expect(mediaTarget("mediaImage", " /media/public/a.png ")).toEqual({
      type: "mediaImage",
      src: "/media/public/a.png",
    });
    expect(mediaTarget("mediaImage", "example.com/a.png")).toEqual({
      type: "mediaImage",
      src: "https://example.com/a.png",
    });
    for (const bad of ["javascript:alert(1)", "http://a.test/a.png", ""])
      expect(mediaTarget("mediaImage", bad)).toHaveProperty("error");
  });
  it("turns a video file into a player and back", () => {
    expect(
      mediaTarget("mediaVideo", "https://youtu.be/dQw4w9WgXcQ"),
    ).toMatchObject({ type: "videoEmbed" });
    expect(mediaTarget("videoEmbed", "/media/public/a.mp4")).toMatchObject({
      type: "mediaVideo",
    });
    expect(
      mediaTarget("audioFile", "https://example.com/a.png"),
    ).toHaveProperty("error");
  });
});

describe("colours, links, source and symbols", () => {
  it("keeps only colours the editor writes, in one form", () => {
    expect(colorOf("ink", "rgb(16, 16, 16)")).toBe("#101010");
    expect(colorOf("ink", "var(--ink-blue)")).toBe("var(--ink-blue)");
    expect(colorOf("ink", "var(--mark-blue)")).toBeNull();
    expect(colorOf("mark", "red")).toBeNull();
  });
  it("offers a first colour that reads well in both themes", () => {
    expect(hardToRead("#d9363e", themeBackgrounds)).toEqual([]);
    expect(hardToRead("#ffffff", themeBackgrounds)).toEqual(["light"]);
    expect(hardToRead("#101010", themeBackgrounds)).toEqual(["dark"]);
  });
  it("completes an address and refuses a script", () => {
    expect(toHref("example.com")).toBe("https://example.com");
    expect(toHref("me@example.com")).toBe("mailto:me@example.com");
    expect(toHref("#part")).toBe("#part");
    expect(toHref("javascript:alert(1)")).toBe("");
  });
  it("breaks HTML into lines without touching text or code", () => {
    expect(
      formatHtml(
        "<ul><li><p>One <b>two</b></p></li></ul><pre><code>a\n  b</code></pre>",
      ),
    ).toBe(
      "<ul>\n  <li>\n    <p>One <b>two</b></p>\n  </li>\n</ul>\n<pre><code>a\n  b</code></pre>",
    );
  });
  it("finds characters and emoji by name", async () => {
    const characters = await loadSymbols.characters();
    expect(searchSymbols(characters, "taka").map((s) => s.char)).toContain("৳");
    const emoji = await loadSymbols.emoji();
    // An astronaut is found by "rocket" too, but after the rocket.
    expect(searchSymbols(emoji, "rocket")[0]?.char).toBe("🚀");
    expect(searchSymbols(emoji, "  ")).toEqual([]);
    expect(codeOf("€")).toBe("U+20AC");
  });
  it("lists and finds every symbol once", async () => {
    for (const load of Object.values(loadSymbols))
      for (const { items } of await load()) {
        const chars = items.map(({ char }) => char);
        expect(new Set(chars).size).toBe(chars.length);
        expect(chars).not.toContain("");
      }
    const pi = searchSymbols(await loadSymbols.characters(), "small letter pi");
    expect(pi.map(({ char }) => char)).toEqual(["π"]);
  });
});
