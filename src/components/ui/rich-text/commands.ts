import type { Editor, Range } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import {
  CheckSquare,
  SquareCode,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Image,
  ImagePlus,
  Info,
  List,
  ListOrdered,
  type LucideIcon,
  Minus,
  MonitorPlay,
  Music,
  Pilcrow,
  Quote,
  Table,
  TextQuote,
  Video,
} from "lucide-react";

import type { PickMedia } from "./nodes";

export interface BlockCommand {
  title: string;
  /** Extra words the slash menu matches. */
  keywords: string;
  icon: LucideIcon;
  run: (editor: Editor, range?: Range) => void;
  /** Cannot be used here (media blocks without a media library). */
  disabled?: boolean;
}

/** Starts a command chain, first removing the typed "/…" if there is one. */
const at = (editor: Editor, range?: Range) => {
  const chain = editor.chain().focus();
  return range ? chain.deleteRange(range) : chain;
};

const mediaCommand = (
  kind: "IMAGE" | "VIDEO",
  pick?: PickMedia,
): BlockCommand => ({
  title: kind === "IMAGE" ? "Image" : "Video",
  keywords: "media upload picture file",
  icon: kind === "IMAGE" ? Image : Video,
  disabled: !pick,
  run: (editor, range) => {
    at(editor, range).run();
    if (!pick) return;
    void pick(kind).then((file) => {
      if (!file) return;
      editor
        .chain()
        .focus()
        .insertContent({
          type: kind === "IMAGE" ? "mediaImage" : "mediaVideo",
          attrs: {
            mediaId: file.id,
            src: file.src,
            alt: file.alt,
            caption: "",
          },
        })
        .run();
    });
  },
});

/** Which "from a web address" dialog to open. */
export type UrlMediaKind = "image" | "video" | "audio";

const URL_COMMANDS: Record<
  UrlMediaKind,
  { title: string; keywords: string; icon: LucideIcon }
> = {
  image: {
    title: "Image from URL",
    keywords: "picture photo link web address https",
    icon: ImagePlus,
  },
  video: {
    title: "Video from URL",
    keywords: "youtube vimeo mp4 embed link web address https",
    icon: MonitorPlay,
  },
  audio: {
    title: "Audio from URL",
    keywords: "sound music podcast mp3 link web address https",
    icon: Music,
  },
};

/** Image / Video / Audio from a web address: no media library needed, the dialog does the asking. */
const urlCommand = (
  kind: UrlMediaKind,
  open?: (kind: UrlMediaKind) => void,
): BlockCommand => ({
  ...URL_COMMANDS[kind],
  disabled: !open,
  run: (editor, range) => {
    at(editor, range).run();
    open?.(kind);
  },
});

export function blockCommands(
  pickMedia?: PickMedia,
  openUrlMedia?: (kind: UrlMediaKind) => void,
): BlockCommand[] {
  const command = (
    title: string,
    keywords: string,
    icon: LucideIcon,
    run: BlockCommand["run"],
  ): BlockCommand => ({ title, keywords, icon, run });
  return [
    command("Text", "paragraph", Pilcrow, (e, r) =>
      at(e, r).setNode("paragraph").run(),
    ),
    command("Intro", "lede lead standfirst", TextQuote, (e, r) =>
      at(e, r).setNode("lede").run(),
    ),
    command("Title", "h1 main big", Heading1, (e, r) =>
      at(e, r).setNode("heading", { level: 1 }).run(),
    ),
    command("Heading", "h2 section", Heading2, (e, r) =>
      at(e, r).setNode("heading", { level: 2 }).run(),
    ),
    command("Subheading", "h3", Heading3, (e, r) =>
      at(e, r).setNode("heading", { level: 3 }).run(),
    ),
    command("Small heading", "h4", Heading4, (e, r) =>
      at(e, r).setNode("heading", { level: 4 }).run(),
    ),
    command("Bulleted list", "ul", List, (e, r) =>
      at(e, r).toggleBulletList().run(),
    ),
    command("Numbered list", "ol", ListOrdered, (e, r) =>
      at(e, r).toggleOrderedList().run(),
    ),
    command("Checklist", "task todo", CheckSquare, (e, r) =>
      at(e, r).toggleTaskList().run(),
    ),
    command("Quote", "blockquote", Quote, (e, r) =>
      at(e, r).toggleBlockquote().run(),
    ),
    command("Callout", "note tip info box", Info, (e, r) =>
      at(e, r).wrapIn("callout").run(),
    ),
    command("Code", "pre snippet", SquareCode, (e, r) =>
      at(e, r).toggleCodeBlock().run(),
    ),
    command("Table", "grid rows columns", Table, (e, r) =>
      at(e, r).insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(),
    ),
    command("Divider", "line rule separator", Minus, (e, r) =>
      at(e, r).setHorizontalRule().run(),
    ),
    mediaCommand("IMAGE", pickMedia),
    mediaCommand("VIDEO", pickMedia),
    urlCommand("image", openUrlMedia),
    urlCommand("video", openUrlMedia),
    urlCommand("audio", openUrlMedia),
  ];
}

/** Swaps the top-level block holding the cursor with its neighbour: reordering without dragging. */
export function moveBlock(editor: Editor, direction: -1 | 1) {
  const { state, view } = editor;
  const { $from } = state.selection;
  const index = $from.index(0);
  const target = index + direction;
  if (target < 0 || target >= state.doc.childCount) return;
  const node = state.doc.child(index);
  const other = state.doc.child(target);
  const start = $from.posAtIndex(index, 0);
  const to = direction === -1 ? start - other.nodeSize : start + other.nodeSize;
  const offset = state.selection.from - start;
  const tr = state.tr.delete(start, start + node.nodeSize).insert(to, node);
  tr.setSelection(
    TextSelection.near(
      tr.doc.resolve(Math.min(to + offset, tr.doc.content.size)),
    ),
  );
  view.dispatch(tr.scrollIntoView());
  view.focus();
}
