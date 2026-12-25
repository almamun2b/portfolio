import type { Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";

export const CASES = [
  { id: "upper", label: "UPPERCASE" },
  { id: "lower", label: "lowercase" },
  { id: "title", label: "Title Case" },
  { id: "sentence", label: "Sentence case" },
] as const;
export type LetterCase = (typeof CASES)[number]["id"];

const capital = (text: string) =>
  text.replace(/\p{L}/u, (letter) => letter.toLocaleUpperCase());

/** `before` is the text of the same block in front of this piece, so a word split by bold stays one word. */
export function changeCase(text: string, to: LetterCase, before = ""): string {
  if (to === "upper") return text.toLocaleUpperCase();
  const lower = text.toLocaleLowerCase();
  if (to === "lower") return lower;
  const pattern =
    to === "title"
      ? /[\p{L}\p{N}\p{M}'’]+/gu
      : /(?:^|[.!?।]["'”’)]*\s+)[^\p{L}\p{N}.!?]*\p{L}/gu;
  const joined = `${before.toLocaleLowerCase()}${lower}`;
  // Letters whose case changes their length would shift the cut below.
  const start = before.toLocaleLowerCase().length;
  return joined
    .replace(pattern, (part) =>
      to === "title"
        ? capital(part)
        : part.replace(/\p{L}$/u, (letter) => letter.toLocaleUpperCase()),
    )
    .slice(start);
}

/** Changes the letters of the selection and keeps every mark on them. */
export function applyCase(editor: Editor, to: LetterCase) {
  const { from, to: end, empty } = editor.state.selection;
  if (empty) return false;
  return editor
    .chain()
    .focus()
    .command(({ tr, state }) => {
      const pieces: { from: number; to: number; node: Node }[] = [];
      state.doc.nodesBetween(from, end, (node, pos, parent) => {
        if (!node.isText || !node.text || parent?.type.spec.code) return;
        const start = Math.max(from, pos);
        const stop = Math.min(end, pos + node.nodeSize);
        const block = state.doc.resolve(start);
        const first = Math.max(from, block.start());
        pieces.push({
          from: start,
          to: stop,
          node: state.schema.text(
            changeCase(
              node.text.slice(start - pos, stop - pos),
              to,
              state.doc.textBetween(first, start, "", " "),
            ),
            node.marks,
          ),
        });
      });
      // From the end, so a piece that grows (ß to SS) doesn't move the others.
      for (const piece of pieces.reverse())
        tr.replaceWith(piece.from, piece.to, piece.node);
      return pieces.length > 0;
    })
    .setTextSelection({ from, to: end })
    .run();
}
