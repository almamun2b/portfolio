import "server-only";

/** A part of a page under one heading. */
export interface Section {
  /** Where it stands: "Title > Heading". */
  heading: string;
  /** The page, with the section to jump to. */
  url: string;
  /** Paragraphs, lists, code: cut between them wherever possible. */
  blocks: string[];
}

/** What is searched, and what the model reads: small enough to be about one thing. */
export interface Passage {
  heading: string;
  url: string;
  content: string;
}

/** About 400 tokens of English. */
export const MAX_PASSAGE = 1500;

const isHeading = (block: string) => /^#{1,4} /.test(block);
const lengthOf = (blocks: string[]) => blocks.join("\n\n").length;

/** Cuts one block that is too long by itself: at line ends, then sentence ends, then words. */
export function cutBlock(block: string, max = MAX_PASSAGE): string[] {
  if (block.length <= max) return [block];
  const fence = /^```[^\n]*\n/.exec(block)?.[0];
  if (fence)
    return cutBlock(
      block.slice(fence.length).replace(/\n```$/, ""),
      max - fence.length - 4,
    ).map((part) => `${fence}${part}\n\`\`\``);
  // "।" ends a Bengali sentence.
  for (const end of [/(?<=\n)/, /(?<=[.!?।]\s)/, /(?<=\s)/]) {
    const pieces = block.split(end);
    if (pieces.length < 2) continue;
    const parts: string[] = [];
    let part = "";
    for (const piece of pieces) {
      if (part && part.length + piece.length > max) {
        parts.push(part);
        part = "";
      }
      part += piece;
    }
    return [...parts, part].flatMap((p) => cutBlock(p.trimEnd(), max));
  }
  return [block.slice(0, max), ...cutBlock(block.slice(max), max)];
}

function splitSection({ heading, url, blocks }: Section): Passage[] {
  const groups: string[][] = [];
  let group: string[] = [];
  for (const block of blocks.flatMap((b) => cutBlock(b))) {
    // A smaller heading is a good place to cut, once there is enough before it.
    const full =
      lengthOf([...group, block]) > MAX_PASSAGE ||
      (isHeading(block) && lengthOf(group) > MAX_PASSAGE / 2);
    if (group.length && full) {
      // A heading goes with what it is about.
      const last = group.at(-1);
      const carried =
        last && group.length > 1 && isHeading(last) ? group.splice(-1) : [];
      groups.push(group);
      group = carried;
    }
    group.push(block);
  }
  if (group.some((block) => !isHeading(block))) groups.push(group);
  return groups.map((g) => ({ heading, url, content: g.join("\n\n") }));
}

export const splitSections = (sections: Section[]): Passage[] =>
  sections.flatMap(splitSection);
