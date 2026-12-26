import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";

import {
  parseAudioUrl,
  parseImageUrl,
  parseVideoUrl,
} from "@/lib/rich-text/media-url";

import type { PickedMedia } from "./nodes";

type Target = { type: string; src: string } | { error: string };

/** A file of this site: "/media/public/photo.png". */
const LOCAL = /^\/(?!\/)\S+$/;

/** What the block becomes with this address: a video changes between a file and a player of its site. */
export function mediaTarget(type: string, address: string): Target {
  const input = address.trim();
  if (type === "mediaImage") {
    if (LOCAL.test(input)) return { type, src: input };
    const image = parseImageUrl(input);
    return image.ok ? { type, src: image.url } : image;
  }
  if (type === "audioFile") {
    if (LOCAL.test(input)) return { type, src: input };
    const audio = parseAudioUrl(input);
    return audio.ok ? { type, src: audio.src } : audio;
  }
  if (LOCAL.test(input)) return { type: "mediaVideo", src: input };
  const video = parseVideoUrl(input);
  return video.ok
    ? {
        type: video.kind === "embed" ? "videoEmbed" : "mediaVideo",
        src: video.src,
      }
    : video;
}

/** Loads the picture, which also shows that there is one. */
const pictureSize = (src: string) =>
  new Promise<{ width: number; height: number } | null>((resolve) => {
    const image = new Image();
    image.onload = () => {
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      resolve(null);
    };
    image.src = src;
  });

/**
 * Puts another file in the media block at `pos`, as one step to undo. The
 * caption, the side and the width stay; the height follows the new picture, so
 * it is never cropped. Returns what is wrong, or null once it is in.
 */
export async function replaceMedia(
  editor: Editor,
  pos: number,
  address: string,
  file?: PickedMedia,
): Promise<string | null> {
  const old = editor.state.doc.nodeAt(pos);
  if (!old) return null;
  const target = mediaTarget(old.type.name, address);
  if ("error" in target) return target.error;
  const picture =
    target.type === "mediaImage" ? await pictureSize(target.src) : null;
  if (target.type === "mediaImage" && !picture)
    return "There is no picture at this address.";
  // The text can have changed while the picture was loading.
  if (editor.isDestroyed || editor.state.doc.nodeAt(pos) !== old) return null;

  const { attrs } = old;
  const width = typeof attrs.width === "number" ? attrs.width : null;
  const words = (file?.alt ?? "") || String(attrs.alt ?? attrs.title ?? "");
  const height =
    width && picture?.width
      ? Math.max(1, Math.round((width * picture.height) / picture.width))
      : null;
  const sameKind = target.type === old.type.name && !picture;
  editor.commands.command(({ tr, state }) => {
    tr.setNodeMarkup(pos, state.schema.nodes[target.type], {
      ...attrs,
      src: target.src,
      mediaId: file?.id ?? "",
      alt: words,
      title: words,
      ...(sameKind ? {} : { width: height ? width : null, height }),
      // A picture that failed to upload is not waited for any more.
      ...{ pending: "", source: "", name: "", progress: "", failed: "" },
    });
    tr.setSelection(NodeSelection.create(tr.doc, pos));
    return true;
  });
  return null;
}
