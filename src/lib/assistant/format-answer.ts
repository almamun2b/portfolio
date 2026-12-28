import {
  linkAnswer,
  type AnswerLink,
  type AnswerPart,
  type ChatSource,
} from "./citations";

export interface AnswerBlock {
  kind: "text" | "bullets" | "numbers";
  /** One for a paragraph, several for a list. */
  lines: AnswerPart[][];
}

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d{1,2}[.)]\s+/;

const kindOf = (line: string): AnswerBlock["kind"] =>
  BULLET.test(line) ? "bullets" : NUMBER.test(line) ? "numbers" : "text";

/** The model is told to write plain text; when it uses bold or a heading anyway, only the signs go. */
const plain = (line: string) =>
  line
    .replace(BULLET, "")
    .replace(NUMBER, "")
    .replace(/^#{1,6}\s+/, "")
    .replace(/\*\*(.+?)\*\*/g, "$1");

/** An answer as paragraphs and lists of text and links. No HTML is ever made from it. */
export function formatAnswer(
  text: string,
  sources: readonly ChatSource[],
): { blocks: AnswerBlock[]; links: AnswerLink[] } {
  const { links } = linkAnswer(text, sources);
  // Each line gets the numbers of the whole answer, not numbers of its own.
  const numbered = (line: string) =>
    linkAnswer(line, sources).parts.map((part) =>
      typeof part === "string"
        ? part
        : part.flatMap(({ url }) => links.find((l) => l.url === url) ?? []),
    );
  const blocks: AnswerBlock[] = [];
  let open = false;
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      open = false;
      continue;
    }
    const kind = kindOf(line);
    const last = blocks.at(-1);
    // A list goes on after an empty line; a paragraph is a line each.
    if (kind !== "text" && last?.kind === kind)
      last.lines.push(numbered(plain(line)));
    else if (last && open && last.kind !== "text" && /^\s{2,}/.test(line))
      last.lines.at(-1)?.push(" ", ...numbered(plain(line.trim())));
    else blocks.push({ kind, lines: [numbered(plain(line))] });
    open = true;
  }
  return { blocks, links };
}
