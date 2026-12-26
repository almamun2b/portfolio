import { colorOf } from "@/lib/rich-text/colors";
import { fontOf } from "@/lib/rich-text/fonts";
import { fontSizeOf, type RichDoc } from "@/lib/rich-text/schema";

const TRANSIENT = ["pending", "source", "name", "progress", "failed"];
const MEDIA = ["mediaImage", "mediaVideo", "audioFile"];

type Node = NonNullable<RichDoc["content"]>[number];
type Mark = NonNullable<Node["marks"]>[number];

/** Only a plain px size, and a font and a colour the editor writes itself, survive; spans from other editors are dropped. */
const keepMark = (mark: Mark): Mark[] => {
  if (mark.type !== "textStyle") return [mark];
  const size = fontSizeOf(mark.attrs.fontSize);
  const font = fontOf(mark.attrs.fontFamily);
  const color = colorOf("ink", mark.attrs.color);
  const attrs = {
    ...(size ? { fontSize: `${size}px` } : {}),
    ...(font ? { fontFamily: font.stack } : {}),
    ...(color ? { color } : {}),
  };
  return size || font || color ? [{ type: "textStyle", attrs }] : [];
};

/**
 * What gets saved: pictures still on their way in are left out, and the bookkeeping the editor keeps on every
 * media block (`pending`, `source`, …) is removed, so stored documents stay exactly as the site expects them.
 */
export function cleanDoc(doc: RichDoc): RichDoc {
  const walk = (nodes: Node[]): Node[] =>
    nodes.flatMap((node): Node[] => {
      if (
        MEDIA.includes(node.type) &&
        (node.attrs?.pending || node.attrs?.failed)
      )
        return [];
      const attrs = node.attrs
        ? Object.fromEntries(
            Object.entries(node.attrs).filter(
              ([key]) => !TRANSIENT.includes(key),
            ),
          )
        : undefined;
      return [
        {
          ...node,
          ...(attrs ? { attrs } : {}),
          ...(node.content ? { content: walk(node.content) } : {}),
          ...(node.marks ? { marks: node.marks.flatMap(keepMark) } : {}),
        },
      ];
    });
  return { ...doc, content: walk(doc.content) };
}
