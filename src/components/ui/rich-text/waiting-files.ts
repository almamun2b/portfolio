import type { PickedMedia } from "./nodes";

interface WaitingFile {
  file: File;
  /** Its `blob:` address, which works only while the page is open. */
  url: string;
}

let counter = 0;
export const newId = () => `up-${Date.now().toString(36)}-${counter++}`;

/** Of the editors on the page: a picture can be copied from one to another. */
const onPage = new Set<WaitingFiles>();

/**
 * The pasted and dropped files of one editor. They are only in this browser
 * tab until the post is saved: nothing is sent before, and their addresses stop
 * working when the page is left or loaded again. Each block in the text knows
 * its file by the id in `pending`.
 */
export class WaitingFiles {
  readonly #files = new Map<string, WaitingFile>();
  readonly #stored = new Map<string, PickedMedia>();

  /** Keeps a file and gives the address that shows it. */
  add(id: string, file: File): string {
    const url = URL.createObjectURL(file);
    this.#files.set(id, { file, url });
    return url;
  }

  get(id: string): WaitingFile | undefined {
    const own = this.#files.get(id);
    if (own) return own;
    for (const other of onPage) {
      const copied = other.#files.get(id);
      if (!copied) continue;
      this.add(id, copied.file);
      return this.#files.get(id);
    }
    return undefined;
  }

  /** What the file became once it was sent, so undo or a failed save never sends it again. */
  stored(id: string): PickedMedia | undefined {
    for (const files of [this, ...onPage]) {
      const media = files.#stored.get(id);
      if (media) return media;
    }
    return undefined;
  }

  keep(id: string, media: PickedMedia) {
    this.#stored.set(id, media);
    const file = this.#files.get(id);
    if (file) URL.revokeObjectURL(file.url);
    this.#files.delete(id);
  }

  /** The page is on screen. Coming back to it gives every file a new address. */
  open() {
    onPage.add(this);
    for (const item of this.#files.values())
      item.url ||= URL.createObjectURL(item.file);
  }

  /** The page was left: the addresses stop working. */
  close() {
    onPage.delete(this);
    for (const item of this.#files.values()) {
      URL.revokeObjectURL(item.url);
      item.url = "";
    }
  }
}

const EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const named = (name: string, type: string) =>
  `${name.replace(/\.[^.]+$/, "") || "image"}.${EXTENSION[type] ?? "png"}`;

/** A `data:` address decoded in place, so it never depends on what the page may fetch. Throws when it is damaged. */
export function fromDataUri(source: string, name: string): File {
  const match = /^data:([^;,]*)((?:;[^;,]*)*),(.*)$/s.exec(source);
  if (!match) throw new Error("bad data address");
  const [, type = "image/png", flags = "", body = ""] = match;
  const text = flags.includes(";base64")
    ? atob(body)
    : decodeURIComponent(body);
  const bytes = Uint8Array.from(text, (ch) => ch.charCodeAt(0));
  return new File([bytes], named(name, type), { type });
}

/** A picture of another page, when that site lets this one read it. */
export async function fromAddress(source: string, name: string): Promise<File> {
  const answer = await fetch(source);
  const blob = await answer.blob();
  if (!answer.ok || !blob.type.startsWith("image/"))
    throw new Error("not a picture");
  return new File([blob], named(name, blob.type), { type: blob.type });
}
