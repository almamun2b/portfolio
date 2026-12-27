import { describe, expect, it } from "vitest";
import {
  citedSources,
  linkAnswer,
  withoutMarks,
} from "@/lib/assistant/citations";

const sources = [
  { n: 1, title: "About", url: "/about" },
  { n: 2, title: "Hub", url: "/projects/hub" },
  { n: 3, title: "Hub, again", url: "/projects/hub" },
];

describe("citedSources", () => {
  it("takes what is cited, in its order, once, and only what exists", () => {
    expect(
      citedSources("A [3]. B [1, 3][42]. C [x] [].", sources).map((s) => s.n),
    ).toEqual([3, 1]);
  });
});

describe("linkAnswer", () => {
  it("numbers the links anew and joins passages of one address", () => {
    const { parts, links } = linkAnswer("Hub [2][3], he [1].", sources);
    const hub = { label: 1, title: "Hub", url: "/projects/hub" };
    const about = { label: 2, title: "About", url: "/about" };
    expect(links).toEqual([hub, about]);
    expect(parts).toEqual(["Hub", [hub], [hub], ", he", [about], "."]);
  });

  it("drops a mark that points to nothing, and one that is still arriving", () => {
    expect(linkAnswer("Yes [9]. No [1", sources).parts).toEqual([
      "Yes",
      ". No",
    ]);
  });

  it("never makes a link of an address in the text", () => {
    const text = "See https://evil.example and [here](javascript:x)";
    expect(linkAnswer(text, sources)).toEqual({ parts: [text], links: [] });
  });
});

it("withoutMarks leaves the words", () => {
  expect(withoutMarks("A [1, 2] b[3].")).toBe("A b.");
});
