import { checkFile } from "@/lib/files";

// What the media library accepts. The browser uses it to refuse a file early
// and the server uses it as the real rule, so both always agree. SVG and HTML
// are left out on purpose: they can carry scripts.

export const MEDIA_KINDS = ["IMAGE", "VIDEO", "AUDIO", "DOCUMENT"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/** Whether anything of the site shows a file: a post, a project, an account or the CV link. */
export const MEDIA_USAGES = ["USED", "UNUSED"] as const;
export type MediaUsage = (typeof MEDIA_USAGES)[number];

const MB = 1_000_000;

export const MEDIA_LIMITS: Record<MediaKind, number> = {
  IMAGE: 10 * MB,
  VIDEO: 100 * MB,
  AUDIO: 25 * MB,
  DOCUMENT: 20 * MB,
};

export const KIND_LABELS: Record<MediaKind, string> = {
  IMAGE: "Image",
  VIDEO: "Video",
  AUDIO: "Audio",
  DOCUMENT: "Document",
};

const OFFICE = "application/vnd.openxmlformats-officedocument";

/** Extension (as stored) -> kind and content type. */
const TYPES = {
  jpg: ["IMAGE", "image/jpeg"],
  png: ["IMAGE", "image/png"],
  webp: ["IMAGE", "image/webp"],
  avif: ["IMAGE", "image/avif"],
  gif: ["IMAGE", "image/gif"],
  mp4: ["VIDEO", "video/mp4"],
  webm: ["VIDEO", "video/webm"],
  mp3: ["AUDIO", "audio/mpeg"],
  m4a: ["AUDIO", "audio/mp4"],
  wav: ["AUDIO", "audio/wav"],
  ogg: ["AUDIO", "audio/ogg"],
  pdf: ["DOCUMENT", "application/pdf"],
  doc: ["DOCUMENT", "application/msword"],
  docx: ["DOCUMENT", `${OFFICE}.wordprocessingml.document`],
  xls: ["DOCUMENT", "application/vnd.ms-excel"],
  xlsx: ["DOCUMENT", `${OFFICE}.spreadsheetml.sheet`],
  ppt: ["DOCUMENT", "application/vnd.ms-powerpoint"],
  pptx: ["DOCUMENT", `${OFFICE}.presentationml.presentation`],
  txt: ["DOCUMENT", "text/plain"],
  csv: ["DOCUMENT", "text/csv"],
} as const satisfies Record<string, readonly [MediaKind, string]>;

export type MediaExtension = keyof typeof TYPES;

export interface MediaRule {
  extension: MediaExtension;
  kind: MediaKind;
  mimeType: string;
  maxSize: number;
}

const isKnown = (extension: string): extension is MediaExtension =>
  Object.hasOwn(TYPES, extension);

/** The rule for a file name, or null when its type is not accepted. */
export function mediaRule(name: string): MediaRule | null {
  const raw = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
  const extension = raw === "jpeg" ? "jpg" : raw;
  if (!isKnown(extension)) return null;
  const [kind, mimeType] = TYPES[extension];
  return { extension, kind, mimeType, maxSize: MEDIA_LIMITS[kind] };
}

/** What the library calls a new file: "Designer.png" -> "Designer". */
export function titleOf(name: string): string {
  const title = mediaRule(name) ? name.replace(/\.[^.]+$/, "").trim() : name;
  return title === "" ? name : title;
}

/** An `accept` list for the file dialog. */
export function acceptFor(kinds: readonly MediaKind[] = MEDIA_KINDS): string {
  const extensions = Object.entries(TYPES)
    .filter(([, [kind]]) => kinds.includes(kind))
    .map(([extension]) => `.${extension}`);
  return (kinds.includes("IMAGE") ? [...extensions, ".jpeg"] : extensions).join(
    ",",
  );
}

/** Why a file can't go into the library, in words; null when it can. */
export function checkMediaFile(
  file: { name: string; type: string; size: number },
  kinds: readonly MediaKind[] = MEDIA_KINDS,
): string | null {
  return checkFile(file, {
    accept: acceptFor(kinds),
    maxSize: mediaRule(file.name)?.maxSize,
  });
}

/** PUBLIC: anyone with the link. PRIVATE: signed-in admins only, never on the site. */
export const MEDIA_VISIBILITIES = ["PUBLIC", "PRIVATE"] as const;
export type MediaVisibility = (typeof MEDIA_VISIBILITIES)[number];
