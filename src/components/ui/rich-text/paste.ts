import type { EditorView } from "@tiptap/pm/view";

/** Files that are on their way in, by the id their placeholder node carries. */
export const pendingFiles = new Map<string, File>();

let counter = 0;
const newId = () => `up-${Date.now().toString(36)}-${counter++}`;

const MEDIA_NODE = { IMAGE: "mediaImage", VIDEO: "mediaVideo" } as const;
export const kindOf = (file: File) =>
  file.type.startsWith("video/") ? "VIDEO" : "IMAGE";

/** Where a block dropped or pasted at `pos` goes: after the top-level block that holds it. */
const boundary = (view: EditorView, pos: number) => {
  const $pos = view.state.doc.resolve(pos);
  return $pos.depth ? $pos.after(1) : pos;
};

/** Puts one placeholder per file into the document; the upload hook turns each into a real block. */
export function insertFiles(view: EditorView, files: File[], pos: number) {
  const { schema } = view.state;
  const nodes = files.flatMap((file) => {
    const type = schema.nodes[MEDIA_NODE[kindOf(file)]];
    if (!type) return [];
    const id = newId();
    pendingFiles.set(id, file);
    const attrs = {
      pending: id,
      src: URL.createObjectURL(file),
      alt: file.name.replace(/\.[^.]+$/, ""),
    };
    return [type.create(attrs)];
  });
  if (!nodes.length) return false;
  view.dispatch(
    view.state.tr.insert(boundary(view, pos), nodes).scrollIntoView(),
  );
  return true;
}

const wanted = (files: FileList | null | undefined) =>
  [...(files ?? [])].filter((f) => /^(image|video)\//.test(f.type));

/**
 * Paste: pictures copied on their own (a screenshot, "Copy image") become blocks. When the clipboard also carries
 * text, the text wins and its pictures come in through `cleanPastedHtml`.
 */
export function handlePaste(view: EditorView, event: ClipboardEvent) {
  const files = wanted(event.clipboardData?.files);
  if (!files.length || event.clipboardData?.getData("text/plain").trim())
    return false;
  event.preventDefault();
  return insertFiles(view, files, view.state.selection.from);
}

/** Drop: files from the desktop become blocks where they land. Moving a block inside the editor is left alone. */
export function handleDrop(view: EditorView, event: DragEvent, moved: boolean) {
  const files = wanted(event.dataTransfer?.files);
  if (moved || !files.length) return false;
  event.preventDefault();
  const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
  return insertFiles(view, files, at ?? view.state.selection.from);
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
 * Pasted web pages and documents carry their pictures as <img>. Each one becomes a placeholder block that
 * remembers where the picture is (`source`); the upload hook then fetches and stores it. Page scripts, styles and
 * metadata are dropped, and a link that only wraps a picture is unwrapped.
 */
export function cleanPastedHtml(html: string) {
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
    figure.dataset.pending = newId();
    figure.dataset.source = src;
    figure.dataset.src = src;
    figure.dataset.alt = img.getAttribute("alt") ?? "";
    figure.dataset.name = img.dataset.name ?? "";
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
