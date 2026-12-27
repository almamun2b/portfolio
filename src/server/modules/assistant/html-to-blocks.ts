import "server-only";
import { parseDocument } from "htmlparser2";

type Node = ReturnType<typeof parseDocument>["children"][number];
type Element = Extract<Node, { attribs: unknown }>;

/** A paragraph, a list, a table or a piece of code, as Markdown. */
export interface Block {
  text: string;
  /** Starts a part of its own. Level 2 has an `id` to link to. */
  heading?: { level: number; title: string; id?: string };
}

const isElement = (node: Node): node is Element => "attribs" in node;
const childrenOf = (node: Node): Node[] =>
  "children" in node ? node.children : [];

const isText = (node: Node): node is Extract<Node, { data: string }> =>
  "data" in node;

const HEADING = /^h([1-4])$/;
/** Hold blocks of their own; everything else inside a block is text. */
const WRAPPERS = new Set(["div", "blockquote", "figure", "body"]);
const BLOCKS = new Set(["p", "ul", "ol", "table", "pre", ...WRAPPERS]);

/** The text as written, line breaks included. */
function rawText(node: Node): string {
  if (isText(node)) return node.data;
  if (isElement(node) && node.name === "br") return "\n";
  return childrenOf(node).map(rawText).join("");
}

/** One line of running text. Links keep their words only: an answer may link to nothing but its sources. */
function inline(node: Node): string {
  if (isText(node)) return node.data;
  if (!isElement(node)) return "";
  const inner = () => childrenOf(node).map(inline).join("");
  switch (node.name) {
    case "br":
      return " ";
    case "code":
      return `\`${inner()}\``;
    case "img":
      return node.attribs.alt ? ` (Picture: ${node.attribs.alt}) ` : "";
    case "input":
      return "checked" in node.attribs ? "[x] " : "[ ] ";
    case "iframe":
      return node.attribs.title ? ` (Video: ${node.attribs.title}) ` : "";
    case "p":
    case "div":
      return `${inner()} `;
    default:
      return inner();
  }
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const lineOf = (nodes: Node[]) => oneLine(nodes.map(inline).join(""));

function list(node: Element, depth = 0): string {
  const items = childrenOf(node)
    .filter(isElement)
    .filter((child) => child.name === "li");
  const isList = (child: Node): child is Element =>
    isElement(child) && (child.name === "ul" || child.name === "ol");
  return items
    .map((item, i) => {
      const parts = childrenOf(item);
      const mark = node.name === "ol" ? `${i + 1}.` : "-";
      const own = lineOf(parts.filter((part) => !isList(part)));
      const nested = parts.filter(isList).map((sub) => list(sub, depth + 1));
      return [`${"  ".repeat(depth)}${mark} ${own}`, ...nested].join("\n");
    })
    .join("\n");
}

function rowsOf(node: Node): Element[] {
  return childrenOf(node)
    .filter(isElement)
    .flatMap((child) => (child.name === "tr" ? [child] : rowsOf(child)));
}

/** Every row names its columns, so a row still makes sense when a table is cut. */
function table(node: Element): string {
  const rows = rowsOf(node).map((row) =>
    childrenOf(row)
      .filter(isElement)
      .map((cell) => lineOf(childrenOf(cell))),
  );
  const [head = [], ...body] = rows;
  if (!body.length) return head.join(" | ");
  return body
    .map((cells) => {
      const named = cells.map((cell, i) =>
        head[i] ? `${head[i]}: ${cell}` : cell,
      );
      return `- ${named.join("; ")}`;
    })
    .join("\n");
}

function code(node: Element): string {
  const language = childrenOf(node)
    .filter(isElement)
    .map((child) => /language-([\w-]+)/.exec(child.attribs.class ?? "")?.[1])
    .find(Boolean);
  return `\`\`\`${language ?? ""}\n${rawText(node).trim()}\n\`\`\``;
}

function blocksOf(nodes: Node[]): Block[] {
  const blocks: Block[] = [];
  let loose: Node[] = [];
  const flush = () => {
    const text = lineOf(loose);
    if (text) blocks.push({ text });
    loose = [];
  };
  for (const node of nodes) {
    const name = isElement(node) ? node.name : "";
    const level = Number(HEADING.exec(name)?.[1]);
    if (!isElement(node) || !(level || BLOCKS.has(name))) {
      loose.push(node);
      continue;
    }
    flush();
    if (level) {
      const title = lineOf(childrenOf(node));
      if (title)
        blocks.push({
          text: `${"#".repeat(level)} ${title}`,
          heading: { level, title, id: node.attribs.id },
        });
    } else if (WRAPPERS.has(name)) blocks.push(...blocksOf(childrenOf(node)));
    else if (name === "p") loose.push(node);
    else {
      const text =
        name === "pre"
          ? code(node)
          : name === "table"
            ? table(node)
            : list(node);
      if (text.trim()) blocks.push({ text });
    }
    if (name === "p") flush();
  }
  flush();
  return blocks;
}

/** A post's sanitized HTML as Markdown blocks: what a model reads best, at half the length. */
export const htmlToBlocks = (html: string): Block[] =>
  blocksOf(parseDocument(html).children);
