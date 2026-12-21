import { Extension } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";

const TEXT_LINES = ["paragraph", "heading", "lede"];

/**
 * The empty line at the very end of a block, with everything around it that would be left empty: an empty text,
 * heading, intro or code line, the last empty item of a list, or a quote or callout holding only an empty line.
 * Returns how many closing tokens sit after it inside the block and its size, or null when the block ends in text,
 * a picture, a table or a divider.
 */
function trailingEmpty(
  block: ProseNode,
): { size: number; closing: number } | null {
  const chain: ProseNode[] = [block];
  let line = block;
  while (!line.isTextblock) {
    if (line.isAtom || line.childCount === 0) return null;
    line = line.child(line.childCount - 1);
    chain.push(line);
  }
  if (line.content.size > 0) return null;
  // Climb while the parent would be left with nothing but this line.
  let top = chain.length - 1;
  while (top > 0 && chain[top - 1]?.childCount === 1) top -= 1;
  return { size: (chain[top] ?? line).nodeSize, closing: top };
}

/**
 * Backspace at the very start of a top-level line (text, intro, heading):
 * - the block above is empty: remove that empty block and leave this line exactly as it is (type, level,
 *   alignment, marks), so the text never turns into a bullet or a quote and a heading stays a heading;
 * - a heading or intro under a block with text: the first press turns it into normal text and keeps the line,
 *   a second press merges it into the line above (the way Notion and CKEditor behave).
 * Everything else, including lists, quotes, callouts and code blocks themselves, keeps the default handling.
 */
export const BackspaceToText = Extension.create({
  name: "backspaceToText",
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        const { selection } = editor.state;
        if (!selection.empty) return false;
        const { $from } = selection;
        const block = $from.parent;
        if (
          $from.depth !== 1 ||
          $from.parentOffset !== 0 ||
          !TEXT_LINES.includes(block.type.name)
        ) {
          return false;
        }

        const index = $from.index(0);
        const above = index > 0 ? $from.node(0).child(index - 1) : null;
        const empty =
          above && block.content.size > 0 ? trailingEmpty(above) : null;
        if (empty) {
          const end = $from.before(1) - empty.closing;
          return editor.commands.command(({ tr }) => {
            tr.delete(end - empty.size, end);
            return true;
          });
        }

        if (block.type.name === "paragraph") return false;
        const textAlign = block.attrs.textAlign as string | null | undefined;
        return editor
          .chain()
          .focus()
          .setNode("paragraph", textAlign ? { textAlign } : {})
          .run();
      },
    };
  },
});
