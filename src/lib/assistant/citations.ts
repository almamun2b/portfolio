// An answer names its sources as [1] or [2, 3], the numbers of the passages the
// model was given. Nothing else in it becomes a link: whatever address a model
// writes stays plain text.

export interface ChatSource {
  /** The number in the answer. */
  n: number;
  title: string;
  /** A page of this site, with the section to jump to. */
  url: string;
}

const MARK = /\s?\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g;
/** The beginning of a mark that is still arriving. */
const HALF_MARK = /\s?\[[\d,\s]*$/;

const numbersIn = (mark: string) => mark.split(",").map(Number);

/** The sources an answer cites, in the order it cites them. Numbers that no passage had are ignored. */
export function citedSources(
  text: string,
  sources: readonly ChatSource[],
): ChatSource[] {
  const cited = new Set(
    [...text.matchAll(MARK)].flatMap(([, list = ""]) => numbersIn(list)),
  );
  return [...cited].flatMap(
    (n) => sources.find((source) => source.n === n) ?? [],
  );
}

export interface AnswerLink {
  /** 1, 2, 3 in the order of the answer, whatever numbers the model used. */
  label: number;
  title: string;
  url: string;
}
export type AnswerPart = string | AnswerLink[];

/**
 * An answer cut into text and links, with the list of links under it. Two
 * passages of one section are one link, and a mark that points to nothing is
 * left out.
 */
export function linkAnswer(
  text: string,
  sources: readonly ChatSource[],
): { parts: AnswerPart[]; links: AnswerLink[] } {
  const links = new Map<string, AnswerLink>();
  for (const { title, url } of citedSources(text, sources))
    if (!links.has(url)) links.set(url, { label: links.size + 1, title, url });

  const parts: AnswerPart[] = [];
  let end = 0;
  for (const match of text.matchAll(MARK)) {
    const before = text.slice(end, match.index);
    if (before) parts.push(before);
    end = match.index + match[0].length;
    const here = numbersIn(match[1] ?? "").flatMap((n) => {
      const url = sources.find((source) => source.n === n)?.url;
      return (url ? links.get(url) : undefined) ?? [];
    });
    if (here.length) parts.push([...new Set(here)]);
  }
  const rest = text.slice(end).replace(HALF_MARK, "");
  if (rest) parts.push(rest);
  return { parts, links: [...links.values()] };
}

/** For the next question: the old numbers would point to the wrong passages. */
export const withoutMarks = (text: string) => text.replace(MARK, "");
