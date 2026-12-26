import { Selection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

import { toast } from "@/components/ui/toast";
import { checkMediaFile, mediaRule } from "@/lib/media/rules";

import type { EditorMediaKind } from "./nodes";

import { fromDataUri, newId, type WaitingFiles } from "./waiting-files";

const MEDIA_NODE = {
  IMAGE: "mediaImage",
  VIDEO: "mediaVideo",
  AUDIO: "audioFile",
} as const;

/** By its name, as the library does; by its type when the name says nothing. */
export function kindOf({
  name,
  type,
}: Pick<File, "name" | "type">): EditorMediaKind {
  const kind = mediaRule(name)?.kind;
  if (kind && kind !== "DOCUMENT") return kind;
  if (type.startsWith("video/")) return "VIDEO";
  return type.startsWith("audio/") ? "AUDIO" : "IMAGE";
}

/** Why a file can't be added, said at once and not only when the post is saved. */
function problemOf(file: File, kinds: readonly EditorMediaKind[]) {
  const { name, type, size } = file;
  // A big picture is made smaller before it is sent, so its size says nothing yet.
  const known = kindOf(file) === "IMAGE" ? Math.min(size, 1) : size;
  return checkMediaFile({ name, type, size: known }, kinds);
}

/** Where blocks dropped or pasted at `pos` go: after the top-level block that holds it, or in place of an empty line. */
function placeFor(view: EditorView, pos: number): [from: number, to: number] {
  const $pos = view.state.doc.resolve(pos);
  if (!$pos.depth) return [pos, pos];
  const { type, content } = $pos.parent;
  const empty = $pos.depth === 1 && type.name === "paragraph" && !content.size;
  return [empty ? $pos.before(1) : $pos.after(1), $pos.after(1)];
}

/** Puts one block per file into the document. The files stay in this browser tab until the post is saved. */
export function insertFiles(
  view: EditorView,
  files: File[],
  pos: number,
  waiting: WaitingFiles,
  kinds: readonly EditorMediaKind[] = ["IMAGE", "VIDEO", "AUDIO"],
) {
  const { schema } = view.state;
  const nodes = files.flatMap((file) => {
    const problem = problemOf(file, kinds);
    if (problem) {
      toast.error(`${file.name}: ${problem}`);
      return [];
    }
    const type = schema.nodes[MEDIA_NODE[kindOf(file)]];
    if (!type) return [];
    const id = newId();
    const words = file.name.replace(/\.[^.]+$/, "");
    // A picture and a video have an alt text, a sound has a title.
    const attrs = {
      pending: id,
      src: waiting.add(id, file),
      alt: words,
      title: words,
    };
    return [type.create(attrs)];
  });
  if (!nodes.length) return false;
  const [from, to] = placeFor(view, pos);
  const tr = view.state.tr.replaceWith(from, to, nodes);
  if (from !== to) {
    const end = nodes.reduce((sum, node) => sum + node.nodeSize, from);
    // At the end of the text there has to be a line to go on writing.
    const line = schema.nodes.paragraph;
    if (end === tr.doc.content.size && line) tr.insert(end, line.create());
    tr.setSelection(Selection.near(tr.doc.resolve(end)));
  }
  view.dispatch(tr.scrollIntoView());
  return true;
}

const wanted = (files: FileList | null | undefined) =>
  [...(files ?? [])].filter((f) => /^(image|video|audio)\//.test(f.type));

/**
 * Paste: pictures copied on their own (a screenshot, "Copy image") become blocks. When the clipboard also carries
 * text, the text wins and its pictures come in through `cleanPastedHtml`.
 */
export function handlePaste(
  view: EditorView,
  event: ClipboardEvent,
  waiting: WaitingFiles,
) {
  const files = wanted(event.clipboardData?.files);
  if (!files.length || event.clipboardData?.getData("text/plain").trim())
    return false;
  event.preventDefault();
  return insertFiles(view, files, view.state.selection.to, waiting);
}

/** Drop: files from the desktop become blocks where they land. Moving a block inside the editor is left alone. */
export function handleDrop(
  view: EditorView,
  event: DragEvent,
  moved: boolean,
  waiting: WaitingFiles,
) {
  const files = wanted(event.dataTransfer?.files);
  if (moved || !files.length) return false;
  event.preventDefault();
  const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
  return insertFiles(view, files, at ?? view.state.selection.from, waiting);
}

/** The look of the page the text comes from, which would not fit this site. */
const FOREIGN = ["color", "background", "background-color", "line-height"];

/** Text copied in this editor keeps all of its styling; text from anywhere else leaves its colours and line heights behind. */
export function dropForeignStyles(html: string) {
  if (html.includes("data-pm-slice")) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const element of doc.querySelectorAll<HTMLElement>("[style]")) {
    for (const name of FOREIGN) element.style.removeProperty(name);
    if (!element.getAttribute("style")) element.removeAttribute("style");
  }
  return doc.body.innerHTML;
}

const TRACKING = 3; // px: an image this small is a tracking pixel, not content

/**
 * Pasted web pages and documents carry their pictures as <img>. Each one becomes a block of its own:
 * one written into the text (`data:`) is a file right away, any other remembers where it is (`source`) and is then
 * fetched. Page scripts, styles and metadata are dropped, and a link that only wraps a picture is unwrapped.
 */
export function cleanPastedHtml(html: string, waiting: WaitingFiles) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc
    .querySelectorAll(
      "script, style, meta, link, noscript, iframe, object, embed",
    )
    .forEach((el) => {
      el.remove();
    });
  for (const img of doc.querySelectorAll("img")) {
    if (img.closest("figure[data-kind]")) continue; // our own block, copied inside the editor
    const src =
      img.currentSrc !== "" ? img.currentSrc : (img.getAttribute("src") ?? "");
    const small = [img.width, img.height].some((n) => n > 0 && n <= TRACKING);
    if (!src || small) {
      img.remove();
      continue;
    }
    const figure = doc.createElement("figure");
    figure.dataset.kind = "mediaImage";
    const id = newId();
    const alt = img.getAttribute("alt") ?? "";
    const name = img.dataset.name ?? "";
    figure.dataset.pending = id;
    figure.dataset.alt = alt;
    figure.dataset.name = name;
    if (src.startsWith("data:")) {
      try {
        figure.dataset.src = waiting.add(id, fromDataUri(src, name || alt));
      } catch {
        figure.dataset.failed = "This picture can't be read.";
      }
    } else {
      figure.dataset.source = src;
      figure.dataset.src = src;
    }
    const caption = img
      .closest("figure")
      ?.querySelector("figcaption")
      ?.textContent.trim();
    if (caption) figure.dataset.caption = caption;
    const link = img.parentElement;
    const target =
      link?.tagName === "A" && link.children.length === 1 ? link : img;
    target.replaceWith(figure);
  }
  return doc.body.innerHTML;
}
