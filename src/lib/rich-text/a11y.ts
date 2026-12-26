import type { ThemeBackgrounds } from "./colors";
import { hardToRead } from "./colors";

/** The part of an editor document the check reads. */
export interface CheckNode {
  type: { name: string };
  attrs: Record<string, unknown>;
  textContent: string;
  isText: boolean;
  text?: string | undefined;
  marks: readonly { type: { name: string }; attrs: Record<string, unknown> }[];
  childCount: number;
  child: (index: number) => CheckNode;
  descendants: (
    visit: (node: CheckNode, pos: number) => boolean | undefined,
  ) => void;
}

export interface A11yIssue {
  /** Where it is in the document. */
  pos: number;
  title: string;
  /** What to do about it. */
  help: string;
  /** The words it is about. */
  about: string;
}

/** Link text that says nothing when it is read on its own. */
const VAGUE =
  /^(?:click here|here|this|link|read more|more|learn more|see more|this link|এখানে|এখানে ক্লিক করুন|ক্লিক করুন|আরও পড়ুন|আরো পড়ুন|বিস্তারিত|লিংক)[\s.!:।]*$/i;

const attr = (node: CheckNode, name: string) => {
  const value = node.attrs[name];
  return typeof value === "string" ? value.trim() : "";
};

function mediaIssue(node: CheckNode, pos: number): A11yIssue[] {
  const about = attr(node, "caption") || attr(node, "src").split("/").at(-1);
  if (node.type.name === "mediaImage" && !attr(node, "alt"))
    return [
      {
        pos,
        title: "Picture without alt text (description)",
        help: "Select the picture and write its alt text: what it shows.",
        about: about ?? "",
      },
    ];
  if (
    (node.type.name === "videoEmbed" || node.type.name === "audioFile") &&
    !attr(node, "title")
  )
    return [
      {
        pos,
        title: `${node.type.name === "audioFile" ? "Audio" : "Video"} without a title`,
        help: "Select the player and give it a title.",
        about: about ?? "",
      },
    ];
  return [];
}

function headingIssue(
  node: CheckNode,
  pos: number,
  previous: number,
): A11yIssue[] {
  const level = Number(node.attrs.level);
  const about = node.textContent.trim();
  if (!about)
    return [
      {
        pos,
        title: "Empty heading",
        help: "Write the heading, or delete the line.",
        about: "",
      },
    ];
  if (level === 1)
    return [
      {
        pos,
        title: "A second page title",
        help: "The title of the post is the page's Title already. Use Heading here.",
        about,
      },
    ];
  // The post's own title is the first level.
  if (level > previous + 1)
    return [
      {
        pos,
        title: "Heading level skipped",
        help: `This is level ${level}, but the one above it is level ${previous}. Use level ${previous + 1}.`,
        about,
      },
    ];
  return [];
}

const hasHeader = (node: CheckNode): boolean =>
  Array.from({ length: node.childCount }, (_, i) => node.child(i)).some(
    (child) => child.type.name === "tableHeader" || hasHeader(child),
  );

const tableIssue = (node: CheckNode, pos: number): A11yIssue[] =>
  hasHeader(node)
    ? []
    : [
        {
          pos: pos + 3,
          title: "Table without headers",
          help: "Turn its first row or column into a header from the table's menu.",
          about: node.textContent.slice(0, 60),
        },
      ];

/** What would keep someone from reading the article. An empty list means nothing was found. */
export function checkA11y(
  doc: CheckNode,
  backgrounds: ThemeBackgrounds,
): A11yIssue[] {
  const issues: A11yIssue[] = [];
  let level = 1;
  // One link or colour can be cut into pieces by bold; it is reported once.
  let link: { href: unknown; pos: number; text: string; end: number } | null =
    null;
  let hard: { color: unknown; end: number } | null = null;
  const endLink = () => {
    if (link && VAGUE.test(link.text.trim()))
      issues.push({
        pos: link.pos,
        title: "Link text says too little",
        help: "Name the page the link goes to.",
        about: link.text.trim(),
      });
    link = null;
  };

  doc.descendants((node, pos) => {
    if (node.isText) {
      const text = node.text ?? "";
      const href = node.marks.find((m) => m.type.name === "link")?.attrs.href;
      if (link && (link.end !== pos || link.href !== href)) endLink();
      if (href !== undefined) {
        if (link) {
          link.text += text;
          link.end = pos + text.length;
        } else link = { href, pos, text, end: pos + text.length };
      }
      const color = node.marks.find((m) => m.type.name === "textStyle")?.attrs
        .color;
      const highlighted = node.marks.some((m) => m.type.name === "highlight");
      const themes =
        typeof color === "string" && !highlighted
          ? hardToRead(color, backgrounds)
          : [];
      if (themes.length) {
        if (hard?.color !== color || hard?.end !== pos)
          issues.push({
            pos,
            title: "Text colour is hard to read",
            help: `It has too little contrast in the ${themes.join(" and ")} theme. Choose one of the eight colours.`,
            about: text.trim().slice(0, 60),
          });
        hard = { color, end: pos + text.length };
      }
      return false;
    }
    endLink();
    if (node.type.name === "heading") {
      issues.push(...headingIssue(node, pos, level));
      if (node.textContent.trim())
        level = Math.max(1, Number(node.attrs.level));
    } else if (node.type.name === "table")
      issues.push(...tableIssue(node, pos));
    else issues.push(...mediaIssue(node, pos));
    return true;
  });
  endLink();
  return issues.sort((a, b) => a.pos - b.pos);
}
