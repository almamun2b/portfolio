import type { Editor } from "@tiptap/core";

import {
  parseAudioUrl,
  parseImageUrl,
  parseVideoUrl,
} from "@/lib/rich-text/media-url";

import type { UrlMediaKind } from "./media-commands";

export interface UrlMediaValues {
  url: string;
  /** The picture's description (alt text), or the video player's title. */
  text: string;
  caption: string;
}

/**
 * Puts an image or video from a web address into the editor at the cursor. Returns what is wrong with the address
 * (shown under its field), or `null` once the block is in.
 */
export function insertUrlMedia(
  editor: Editor,
  kind: UrlMediaKind,
  { url, text, caption }: UrlMediaValues,
): string | null {
  const note = caption.trim();
  if (kind === "image") {
    const image = parseImageUrl(url);
    if (!image.ok) return image.error;
    editor
      .chain()
      .focus()
      .insertContent({
        type: "mediaImage",
        attrs: { mediaId: "", src: image.url, alt: text.trim(), caption: note },
      })
      .run();
    return null;
  }
  if (kind === "audio") {
    const audio = parseAudioUrl(url);
    if (!audio.ok) return audio.error;
    editor
      .chain()
      .focus()
      .insertContent({
        type: "audioFile",
        attrs: { src: audio.src, title: text.trim() || "Audio", caption: note },
      })
      .run();
    return null;
  }
  const video = parseVideoUrl(url);
  if (!video.ok) return video.error;
  const node =
    video.kind === "embed"
      ? {
          type: "videoEmbed",
          attrs: {
            src: video.src,
            title: text.trim() || "Video",
            caption: note,
          },
        }
      : {
          type: "mediaVideo",
          attrs: { mediaId: "", src: video.src, alt: "", caption: note },
        };
  editor.chain().focus().insertContent(node).run();
  return null;
}
