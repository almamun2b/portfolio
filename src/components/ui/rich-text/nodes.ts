import { mergeAttributes, Node } from "@tiptap/core";

import {
  audioWidth,
  audioWidthAttrs,
  mediaAlign,
  mediaPixels,
  mediaSizeAttrs,
} from "@/lib/rich-text/media-size";
import { isEmbedSrc } from "@/lib/rich-text/media-url";

/** The blocks the site has that TipTap does not. Their names match `src/lib/rich-text/schema.ts`. */
export const Lede = Node.create({
  name: "lede",
  group: "block",
  content: "inline*",
  // The rule outranks the plain paragraph's. The node itself must not: the first block is the default one.
  parseHTML: () => [{ tag: "p.lede", priority: 60 }],
  renderHTML: ({ HTMLAttributes }) => [
    "p",
    mergeAttributes(HTMLAttributes, { class: "lede" }),
    0,
  ],
});

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "paragraph+",
  defining: true,
  addAttributes: () => ({
    icon: {
      default: "info",
      parseHTML: (element) => element.getAttribute("data-icon") ?? "info",
      renderHTML: ({ icon }) => ({ "data-icon": icon as string }),
    },
  }),
  parseHTML: () => [{ tag: "div.callout" }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, { class: "callout" }),
    ["div", 0],
  ],
});

/**
 * `data-<name>` on the element, else what `inner` reads from the element's own markup. The stored article is
 * sanitized HTML that has lost every `data-*`, so the picture, the video and the caption must be read back from
 * the `<img>`, `<video>`, `<iframe>` and `<figcaption>` themselves.
 */
const plain = (
  name: string,
  inner?: (element: HTMLElement) => string | null | undefined,
) => ({
  default: "",
  parseHTML: (element: HTMLElement) =>
    element.getAttribute(`data-${name}`) ?? inner?.(element) ?? "",
  renderHTML: (attributes: Record<string, unknown>) => {
    const value = attributes[name];
    return { [`data-${name}`]: typeof value === "string" ? value : "" };
  },
});

/** The picture, video or player of a media block; the block itself when it is the bare `<img>` of an older post. */
const mediaOf = (element: HTMLElement) =>
  element.matches("img, video, iframe")
    ? element
    : element.querySelector<HTMLElement>("img, video, iframe");

/** One side of the size the author gave the block; written out with the media itself. */
const side = (name: "width" | "height") => ({
  default: null,
  rendered: false,
  parseHTML: (element: HTMLElement) =>
    mediaPixels(mediaOf(element)?.getAttribute(name)),
});

/** Left or right; none is the middle, where media sits by itself. */
const align = {
  default: null,
  parseHTML: (element: HTMLElement) => mediaAlign(element.dataset.align),
  renderHTML: (attributes: Record<string, unknown>) => {
    const value = mediaAlign(attributes.align);
    return value ? { "data-align": value } : {};
  },
};

const captionOf = (element: HTMLElement) =>
  element.querySelector("figcaption")?.textContent;

/** Read from pasted HTML but written out only by the node itself, and only while it has a value. */
const transient = (name: string) => ({
  default: "",
  rendered: false,
  parseHTML: (element: HTMLElement) =>
    element.getAttribute(`data-${name}`) ?? "",
});

/** Only while the file is not in the library yet (pasted, dropped or chosen from the device); saving uploads it and clears them. */
const waiting = {
  pending: transient("pending"),
  source: transient("source"),
  // The file's own name, when the page it came from tells it.
  name: transient("name"),
  progress: transient("progress"),
  failed: transient("failed"),
};

const stateOf = (attrs: Record<string, unknown>) =>
  Object.fromEntries(
    ["pending", "source", "progress", "failed"].flatMap((name) =>
      attrs[name] ? [[`data-${name}`, attrs[name]]] : [],
    ),
  );

/**
 * An uploaded image or video. The stored link is `mediaId`; `src` only lets the editor show the file. Only
 * blocks that carry a media id are accepted from pasted HTML, so outside images never get in.
 */
function mediaNode(name: "mediaImage" | "mediaVideo") {
  const video = name === "mediaVideo";
  return Node.create({
    name,
    group: "block",
    atom: true,
    draggable: true,
    addAttributes: () => ({
      mediaId: plain("mediaid"),
      src: plain("src", (el) => mediaOf(el)?.getAttribute("src")),
      alt: plain("alt", (el) => mediaOf(el)?.getAttribute("alt")),
      caption: plain("caption", captionOf),
      width: side("width"),
      height: side("height"),
      align,
      ...waiting,
    }),
    parseHTML: () => [
      { tag: `figure[data-kind="${name}"]` },
      // Posts written before this editor hold a bare <img src alt>.
      ...(video ? [] : [{ tag: 'img[src^="https://"]' }]),
    ],
    renderHTML: ({ node, HTMLAttributes }) => {
      const { src, alt, caption } = node.attrs as Record<string, string>;
      const size = mediaSizeAttrs(node.attrs.width, node.attrs.height);
      const media = video
        ? ["video", { src, controls: "", preload: "metadata", ...size }]
        : ["img", { src, alt: alt ?? "", ...size }];
      return [
        "figure",
        mergeAttributes(
          HTMLAttributes,
          { "data-kind": name },
          stateOf(node.attrs),
        ),
        media,
        ...(caption ? [["figcaption", caption]] : []),
      ];
    },
  });
}

export const MediaImage = mediaNode("mediaImage");
export const MediaVideo = mediaNode("mediaVideo");

const embedAttr = (name: "src" | "title" | "caption") => ({
  default: "",
  rendered: false,
  parseHTML: (element: HTMLElement) =>
    name === "caption"
      ? (captionOf(element) ?? "")
      : (element.querySelector("iframe")?.getAttribute(name) ?? ""),
});

/**
 * A video played from its own site (YouTube, Vimeo), saved as an iframe. Only addresses on `EMBED_HOSTS` are read
 * back, and the server's sanitizer holds the same line. `title` is the player's accessible name.
 */
export const VideoEmbed = Node.create({
  name: "videoEmbed",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    src: embedAttr("src"),
    title: embedAttr("title"),
    caption: embedAttr("caption"),
    width: side("width"),
    height: side("height"),
    align,
  }),
  parseHTML: () => [
    {
      tag: 'figure[data-kind="videoEmbed"]',
      getAttrs: (element) =>
        typeof element !== "string" &&
        isEmbedSrc(element.querySelector("iframe")?.getAttribute("src") ?? "")
          ? null
          : false,
    },
  ],
  renderHTML: ({ node, HTMLAttributes }) => {
    const { src, title, caption } = node.attrs as Record<string, string>;
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-kind": "videoEmbed" }),
      [
        "iframe",
        {
          src,
          title: (title ?? "").trim() || "Video",
          loading: "lazy",
          allowfullscreen: "",
          referrerpolicy: "strict-origin-when-cross-origin",
          ...mediaSizeAttrs(node.attrs.width, node.attrs.height),
        },
      ],
      ...(caption ? [["figcaption", caption]] : []),
    ];
  },
});

const AUDIO_SRC = /^(?:https:\/\/|blob:|\/(?!\/))/;

const audioAttr = (name: "src" | "title" | "caption") => ({
  default: "",
  rendered: false,
  parseHTML: (element: HTMLElement) => {
    const audio = element.querySelector("audio");
    if (name === "caption") return captionOf(element) ?? "";
    return audio?.getAttribute(name === "title" ? "aria-label" : "src") ?? "";
  },
});

/**
 * A sound played by the browser's own player: a file of this site or a direct https link. `title` is the player's
 * accessible name (`aria-label`). Other addresses are not read back (`blob:` is a file waiting to be uploaded), and
 * the server's sanitizer holds the same line.
 */
export const AudioFile = Node.create({
  name: "audioFile",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    src: audioAttr("src"),
    title: audioAttr("title"),
    caption: audioAttr("caption"),
    // Only a width: how tall a player is, is up to the browser.
    width: {
      default: null,
      rendered: false,
      parseHTML: (element) =>
        audioWidth(element.querySelector("audio")?.getAttribute("style")),
    },
    align,
    ...waiting,
  }),
  parseHTML: () => [
    {
      tag: 'figure[data-kind="audioFile"]',
      getAttrs: (element) =>
        typeof element !== "string" &&
        AUDIO_SRC.test(
          element.querySelector("audio")?.getAttribute("src") ?? "",
        )
          ? null
          : false,
    },
  ],
  renderHTML: ({ node, HTMLAttributes }) => {
    const { src, title, caption } = node.attrs as Record<string, string>;
    return [
      "figure",
      mergeAttributes(
        HTMLAttributes,
        { "data-kind": "audioFile" },
        stateOf(node.attrs),
      ),
      [
        "audio",
        {
          src,
          controls: "",
          preload: "metadata",
          "aria-label": (title ?? "").trim() || "Audio",
          ...audioWidthAttrs(node.attrs.width),
        },
      ],
      ...(caption ? [["figcaption", caption]] : []),
    ];
  },
});

export interface PickedMedia {
  id: string;
  src: string;
  alt: string;
}

/** What the editor can hold of the media library. */
export type EditorMediaKind = "IMAGE" | "VIDEO" | "AUDIO";

export type PickMedia = (kind: EditorMediaKind) => Promise<PickedMedia | null>;

export type UploadResult =
  { ok: true; media: PickedMedia } | { ok: false; error: string };

/** Stores a file in the media library (with progress) and says what it became. */
export type UploadMedia = (
  file: File,
  kind: EditorMediaKind,
  onProgress: (percent: number) => void,
) => Promise<UploadResult>;

/** Sends the files that are only in this browser tab, and gives the text with their new addresses. */
export type UploadWaiting = () => Promise<
  { ok: true; html: string } | { ok: false; error: string }
>;

/** Its file is being fetched or sent right now. */
export const isBusy = ({ source, progress, failed }: Record<string, unknown>) =>
  Boolean(progress) || (Boolean(source) && !failed);
