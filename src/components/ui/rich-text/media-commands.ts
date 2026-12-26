import type { Editor, Range } from "@tiptap/core";
import {
  FileAudio,
  FileVideo,
  Image,
  ImagePlus,
  Images,
  Link2,
  type LucideIcon,
  MonitorPlay,
  Music,
  Video,
} from "lucide-react";

import type { BlockCommand } from "./commands";
import type { EditorMediaKind, PickedMedia, PickMedia } from "./nodes";
import { pickFiles } from "./pick-files";
import type { WaitingFiles } from "./waiting-files";

/** Which "from a web address" dialog to open. */
export type UrlMediaKind = "image" | "video" | "audio";

/** Where pictures, videos and sounds can come from. What is missing can't be used here. */
export interface MediaSources {
  /** Keeps files of this device until the post is saved. */
  files?: WaitingFiles | undefined;
  /** Opens the media library. */
  pick?: PickMedia | undefined;
  openUrl?: ((kind: UrlMediaKind) => void) | undefined;
}

interface MediaWords {
  kind: EditorMediaKind;
  url: UrlMediaKind;
  keywords: string;
  icon: LucideIcon;
  libraryIcon: LucideIcon;
  urlKeywords: string;
  urlIcon: LucideIcon;
}

export const MEDIA_NAMES = ["Image", "Video", "Audio"] as const;
export type MediaName = (typeof MEDIA_NAMES)[number];

const WORDS: Record<MediaName, MediaWords> = {
  Image: {
    kind: "IMAGE",
    url: "image",
    keywords: "media upload picture photo file device",
    icon: Image,
    libraryIcon: Images,
    urlKeywords: "picture photo link web address https",
    urlIcon: ImagePlus,
  },
  Video: {
    kind: "VIDEO",
    url: "video",
    keywords: "media upload film file device",
    icon: Video,
    libraryIcon: FileVideo,
    urlKeywords: "youtube vimeo mp4 embed link web address https",
    urlIcon: MonitorPlay,
  },
  Audio: {
    kind: "AUDIO",
    url: "audio",
    keywords: "media upload sound music podcast mp3 file device",
    icon: Music,
    libraryIcon: FileAudio,
    urlKeywords: "sound music podcast mp3 link web address https",
    urlIcon: Link2,
  },
};

const blockOf = (kind: EditorMediaKind, { id, src, alt }: PickedMedia) =>
  kind === "AUDIO"
    ? { type: "audioFile", attrs: { src, title: alt || "Audio", caption: "" } }
    : {
        type: kind === "IMAGE" ? "mediaImage" : "mediaVideo",
        attrs: { mediaId: id, src, alt, caption: "" },
      };

/** The names the "/" menu shows, and the toolbar finds its choices by. */
export const mediaTitles = (name: MediaName) => ({
  device: name,
  library: `${name} from media library`,
  url: `${name} from URL`,
});

/** The three ways to add a picture, a video or a sound: a file of this device, one of the library, a web address. */
export function mediaCommands(
  name: MediaName,
  { files, pick, openUrl }: MediaSources,
): BlockCommand[] {
  const words = WORDS[name];
  const titles = mediaTitles(name);
  /** Removes the typed "/…", if there is one, before anything opens. */
  const start = (editor: Editor, range?: Range) => {
    const chain = editor.chain().focus();
    (range ? chain.deleteRange(range) : chain).run();
  };
  return [
    {
      title: titles.device,
      keywords: words.keywords,
      icon: words.icon,
      disabled: !files,
      run: (editor, range) => {
        start(editor, range);
        if (files) pickFiles(editor, words.kind, files);
      },
    },
    {
      title: titles.library,
      keywords: "choose gallery uploaded",
      icon: words.libraryIcon,
      disabled: !pick,
      run: (editor, range) => {
        start(editor, range);
        void pick?.(words.kind).then((file) => {
          if (!file || editor.isDestroyed) return;
          editor.chain().focus().insertContent(blockOf(words.kind, file)).run();
        });
      },
    },
    {
      title: titles.url,
      keywords: words.urlKeywords,
      icon: words.urlIcon,
      disabled: !openUrl,
      run: (editor, range) => {
        start(editor, range);
        openUrl?.(words.url);
      },
    },
  ];
}
