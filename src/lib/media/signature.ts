import type { MediaExtension } from "./rules";

// Does a file really hold what its name says? Only the first bytes are read.
// This catches a renamed program or web page; it is not a virus scan.

/** How much of a file `matchesSignature` needs. */
export const SIGNATURE_BYTES = 1024;

const ascii = (bytes: Uint8Array, from: number, to: number) =>
  String.fromCharCode(...bytes.subarray(from, to));

const starts = (bytes: Uint8Array, signature: number[], from = 0) =>
  signature.every((byte, i) => bytes[from + i] === byte);

/** The brands of an ISO media file (MP4, M4A, AVIF, HEIC): "ftyp" then names of four letters. */
function brands(bytes: Uint8Array): string | null {
  return ascii(bytes, 4, 8) === "ftyp" ? ascii(bytes, 8, 40) : null;
}

const isAvif = (bytes: Uint8Array) => /avi[fs]/.test(brands(bytes) ?? "");
const isIsoMedia = (bytes: Uint8Array) =>
  /^(?!avif|avis|heic|heix|mif1)/.test(brands(bytes) ?? "avif");
const isRiff = (bytes: Uint8Array, form: string) =>
  ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === form;
const isZip = (bytes: Uint8Array) => starts(bytes, [0x50, 0x4b, 0x03, 0x04]);
const isOldOffice = (bytes: Uint8Array) =>
  starts(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const isText = (bytes: Uint8Array) => !bytes.includes(0);

const CHECKS: Record<MediaExtension, (bytes: Uint8Array) => boolean> = {
  jpg: (b) => starts(b, [0xff, 0xd8, 0xff]),
  png: (b) => starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  webp: (b) => isRiff(b, "WEBP"),
  avif: isAvif,
  gif: (b) => ascii(b, 0, 4) === "GIF8",
  mp4: isIsoMedia,
  webm: (b) => starts(b, [0x1a, 0x45, 0xdf, 0xa3]),
  mp3: (b) =>
    ascii(b, 0, 3) === "ID3" ||
    (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0),
  m4a: isIsoMedia,
  wav: (b) => isRiff(b, "WAVE"),
  ogg: (b) => ascii(b, 0, 4) === "OggS",
  pdf: (b) => ascii(b, 0, SIGNATURE_BYTES).includes("%PDF-"),
  doc: isOldOffice,
  xls: isOldOffice,
  ppt: isOldOffice,
  docx: isZip,
  xlsx: isZip,
  pptx: isZip,
  txt: isText,
  csv: isText,
};

export function matchesSignature(
  bytes: Uint8Array,
  extension: MediaExtension,
): boolean {
  return bytes.length > 0 && CHECKS[extension](bytes);
}
