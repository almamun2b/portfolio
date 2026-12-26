import "server-only";
import sanitizeHtml from "sanitize-html";

import { INDENT_VALUES, LINE_HEIGHT_VALUES } from "@/lib/rich-text/block-style";
import { COLOR_VALUES } from "@/lib/rich-text/colors";
import { FONT_STACKS } from "@/lib/rich-text/fonts";
import {
  audioWidth,
  audioWidthAttrs,
  mediaPixels,
  mediaSizeAttrs,
  sideFor,
} from "@/lib/rich-text/media-size";
import { LIST_STYLE_VALUES } from "@/lib/rich-text/list-styles";
import { EMBED_HOSTS } from "@/lib/rich-text/media-url";

// The blog editor (Tiptap) produces HTML. Nothing it sends is trusted: every
// write goes through `sanitizePostHtml`, and pages render only the sanitized
// result. The allow-list matches what the editor toolbar can produce.

// Written by mediaSizeAttrs() alone: the transforms below drop any other style.
const SIZE_STYLE = {
  width: [/^\d{2,4}px$/],
  "aspect-ratio": [/^\d{2,4} \/ \d{2,4}$/],
};

const DIR = { name: "dir", values: ["ltr", "rtl"] };
const INDENT = { name: "data-indent", values: INDENT_VALUES };
/** What every paragraph and heading can carry. */
const BLOCK = ["style", DIR, INDENT];

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "h1",
    "h2",
    "h3",
    "h4",
    "p",
    "br",
    "hr",
    "strong",
    "b",
    "em",
    "u",
    "s",
    "mark",
    "sub",
    "sup",
    "code",
    "pre",
    "blockquote",
    "ul",
    "ol",
    "li",
    "a",
    "img",
    "span",
    "div",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "input",
    "label",
    "figure",
    "figcaption",
    "iframe",
    "video",
    "audio",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "width", "height", "style", "loading", "decoding"],
    // The editor finds its media blocks again by this; any other value is dropped.
    figure: [
      {
        name: "data-kind",
        values: ["mediaImage", "mediaVideo", "videoEmbed", "audioFile"],
      },
      { name: "data-align", values: ["left", "right"] },
    ],
    // The transforms below rebuild both tags from `src` / `title` alone, then set the rest themselves.
    iframe: [
      "src",
      "title",
      "width",
      "height",
      "style",
      "allowfullscreen",
      "loading",
      "referrerpolicy",
      "allow",
      "sandbox",
    ],
    video: ["src", "controls", "preload", "width", "height", "style"],
    audio: ["src", "controls", "preload", "aria-label", "style"],
    // A code block can scroll sideways, so a keyboard user must be able to focus it.
    pre: ["tabindex"],
    code: ["class"],
    span: ["class", "style"],
    mark: ["style"],
    p: ["class", ...BLOCK],
    h1: BLOCK,
    h2: BLOCK,
    h3: BLOCK,
    h4: BLOCK,
    blockquote: [DIR],
    div: ["class", "data-icon"],
    ul: ["data-type", "style", DIR],
    ol: ["start", "style", DIR],
    li: ["data-type", "data-checked"],
    input: ["type", "disabled", "checked", "aria-label"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
  },
  allowedClasses: {
    code: [/^language-[\w-]+$/],
    span: [/^hljs-[\w-]+$/],
    p: ["lede"],
    div: ["callout"],
  },
  allowedStyles: {
    "*": {
      "text-align": [/^(left|center|right|justify)$/],
      "line-height": LINE_HEIGHT_VALUES,
    },
    ul: { "list-style-type": LIST_STYLE_VALUES.bulletList },
    ol: { "list-style-type": LIST_STYLE_VALUES.orderedList },
    mark: {
      "background-color": COLOR_VALUES.mark,
      // Black or white, written with a colour of the author's own (see `textOn`).
      color: [/^(?:#(?:000000|ffffff)|rgb\((?:0, 0, 0|255, 255, 255)\))$/],
    },
    span: {
      color: COLOR_VALUES.ink,
      "font-size": [/^\d{1,2}(?:\.\d)?px$/],
      "font-family": FONT_STACKS,
    },
    img: SIZE_STYLE,
    video: SIZE_STYLE,
    iframe: SIZE_STYLE,
    audio: { width: SIZE_STYLE.width },
  },
  allowedSchemes: ["https", "http", "mailto", "tel"],
  allowedSchemesByTag: {
    img: ["https"],
    iframe: ["https"],
    video: ["https"],
    audio: ["https"],
  },
  // Players come only from these sites (the same list as the CSP `frame-src`).
  allowedIframeHostnames: [...EMBED_HOSTS],
  allowIframeRelativeUrls: false,
  allowProtocolRelative: false,
  // A player or video whose address was rejected above is left with no `src`: remove it, not an empty shell.
  exclusiveFilter: (frame) =>
    (frame.tag === "iframe" ||
      frame.tag === "video" ||
      frame.tag === "audio") &&
    !frame.attribs.src,
  transformTags: {
    img: (tagName, { width, height, style: _style, ...attribs }) => ({
      tagName,
      attribs: { ...attribs, ...mediaSizeAttrs(width, height) },
    }),
    iframe: (tagName, attribs) => ({
      tagName,
      attribs: {
        src: attribs.src ?? "",
        title: attribs.title?.trim() ? attribs.title.trim() : "Video",
        allowfullscreen: "",
        loading: "lazy",
        referrerpolicy: "strict-origin-when-cross-origin",
        allow: "encrypted-media; picture-in-picture; fullscreen",
        sandbox:
          "allow-scripts allow-same-origin allow-presentation allow-popups",
        ...mediaSizeAttrs(attribs.width, attribs.height),
      },
    }),
    video: (tagName, attribs) => ({
      tagName,
      attribs: {
        src: attribs.src ?? "",
        controls: "",
        preload: "metadata",
        ...mediaSizeAttrs(attribs.width, attribs.height),
      },
    }),
    pre: (tagName) => ({ tagName, attribs: { tabindex: "0" } }),
    // A checklist box is read-only on the site and needs a name of its own: the label around it holds nothing.
    input: (tagName, attribs) => ({
      tagName,
      attribs: {
        type: "checkbox",
        disabled: "",
        ...("checked" in attribs ? { checked: "" } : {}),
        "aria-label": "checked" in attribs ? "Done" : "Not done",
      },
    }),
    audio: (tagName, attribs) => ({
      tagName,
      attribs: {
        src: attribs.src ?? "",
        controls: "",
        preload: "metadata",
        "aria-label": attribs["aria-label"]?.trim()
          ? attribs["aria-label"].trim()
          : "Audio",
        ...audioWidthAttrs(audioWidth(attribs.style)),
      },
    }),
    // The author chooses whether a link opens in a new window.
    a: (tagName, { target, title, ...attribs }) => ({
      tagName,
      attribs: {
        ...attribs,
        ...(title?.trim() ? { title: title.trim() } : {}),
        ...(target === "_blank" ? { target } : {}),
        rel: /^https?:/i.test(attribs.href ?? "")
          ? "noopener noreferrer"
          : "noopener",
      },
    }),
  },
};

export function sanitizePostHtml(html: string): string {
  return sanitizeHtml(html, OPTIONS).trim();
}

/**
 * Gives a picture or video the proportions of the file it shows now. One an
 * author sized keeps its width, so the text around it stays where it is.
 */
export function resizeMedia(
  html: string,
  src: string,
  size: { width: number; height: number },
): string {
  return html.replace(/<(?:img|video)\b[^>]*>/g, (tag) => {
    const width = mediaPixels(/\swidth="(\d+)"/.exec(tag)?.[1]);
    if (!tag.includes(`src="${src}"`) || width === null) return tag;
    const height = sideFor("width", width, size.width / size.height);
    const { style = "" } = mediaSizeAttrs(width, height);
    return tag
      .replace(/\sheight="\d+"/, ` height="${String(height)}"`)
      .replace(/\sstyle="[^"]*"/, ` style="${style}"`);
  });
}

/** Plain text of sanitized HTML, for search and reading time. */
export function htmlToText(html: string): string {
  // Block boundaries become spaces first, so "<p>a</p><p>b</p>" is "a b".
  const spaced = html.replace(
    /<\/(?:p|h[1-6]|li|blockquote|pre|ul|ol|div|tr|th|td)>|<br\s*\/?>|<hr\s*\/?>/gi,
    " $&",
  );
  return sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whole minutes at ~220 words per minute, never below 1. */
export function readingMinutes(text: string): number {
  const words = text ? text.split(/\s+/).length : 0;
  return Math.max(1, Math.round(words / 220));
}
