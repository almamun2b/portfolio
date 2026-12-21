/**
 * Web addresses for images and videos typed into the editor. Pure functions with no server-only imports, so the
 * editor dialog, the editor's node parsing and the server's sanitizer all agree on what is allowed.
 */

/** The only hosts a video may be embedded from (iframe). The sanitizer and the CSP `frame-src` both read this. */
export const EMBED_HOSTS = [
  "www.youtube-nocookie.com",
  "player.vimeo.com",
] as const;

const MAX_URL = 2000;
const VIDEO_FILE = /\.(?:mp4|webm|ogv)$/i;
const YOUTUBE_ID = /^[\w-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

export const VIDEO_URL_ERROR =
  "Use a YouTube or Vimeo link, or a direct .mp4 / .webm / .ogv file.";

const AUDIO_FILE = /\.(?:mp3|m4a|aac|wav|ogg|oga|opus|flac)$/i;

export const AUDIO_URL_ERROR =
  "Use a direct link to an audio file: .mp3, .m4a, .aac, .wav, .ogg, .opus or .flac.";

export type AudioUrlResult =
  { ok: true; src: string } | { ok: false; error: string };

export type ImageUrlResult =
  { ok: true; url: string } | { ok: false; error: string };

export type VideoUrlResult =
  | { ok: true; kind: "embed" | "file"; src: string }
  | { ok: false; error: string };

type Parsed = { url: URL } | { error: string };

/** A web address that must be https; a missing scheme is read as https. */
function parseHttps(input: string): Parsed {
  const text = input.trim();
  if (!text) return { error: "Enter a web address." };
  if (text.length > MAX_URL) return { error: "That address is too long." };
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return { error: "That is not a valid web address." };
  }
  if (url.protocol !== "https:")
    return { error: "The address must start with https://" };
  return { url };
}

export function parseImageUrl(input: string): ImageUrlResult {
  const parsed = parseHttps(input);
  return "error" in parsed
    ? { ok: false, error: parsed.error }
    : { ok: true, url: parsed.url.href };
}

const youtubeId = (url: URL): string | null => {
  const [first, second] = url.pathname.split("/").filter(Boolean);
  if (url.hostname === "youtu.be") return first ?? null;
  if (first === "watch") return url.searchParams.get("v");
  return first && ["embed", "shorts", "live", "v"].includes(first)
    ? (second ?? null)
    : null;
};

const vimeoSrc = (url: URL): string | null => {
  const parts = url.pathname.split("/").filter(Boolean);
  const [id, hash] =
    url.hostname === "player.vimeo.com" ? parts.slice(1) : parts;
  if (!id || !/^\d+$/.test(id)) return null;
  const key =
    hash && /^[\da-f]+$/i.test(hash) ? hash : url.searchParams.get("h");
  return `https://player.vimeo.com/video/${id}${key && /^[\da-f]+$/i.test(key) ? `?h=${key}` : ""}`;
};

/** YouTube and Vimeo links become embed addresses; a direct .mp4 / .webm / .ogv file plays in a video tag. */
export function parseVideoUrl(input: string): VideoUrlResult {
  const parsed = parseHttps(input);
  if ("error" in parsed) return { ok: false, error: parsed.error };
  const { url } = parsed;
  if (YOUTUBE_HOSTS.has(url.hostname) || url.hostname === "youtu.be") {
    const id = youtubeId(url);
    if (id && YOUTUBE_ID.test(id)) {
      return {
        ok: true,
        kind: "embed",
        src: `https://www.youtube-nocookie.com/embed/${id}`,
      };
    }
    return { ok: false, error: "That YouTube link has no video in it." };
  }
  if (
    url.hostname === "vimeo.com" ||
    url.hostname === "www.vimeo.com" ||
    url.hostname === "player.vimeo.com"
  ) {
    const src = vimeoSrc(url);
    return src
      ? { ok: true, kind: "embed", src }
      : { ok: false, error: "That Vimeo link has no video in it." };
  }
  if (VIDEO_FILE.test(url.pathname))
    return { ok: true, kind: "file", src: url.href };
  return { ok: false, error: VIDEO_URL_ERROR };
}

/** Only a direct https link to an audio file: it plays in the browser's own player, with no third party. */
export function parseAudioUrl(input: string): AudioUrlResult {
  const parsed = parseHttps(input);
  if ("error" in parsed) return { ok: false, error: parsed.error };
  return AUDIO_FILE.test(parsed.url.pathname)
    ? { ok: true, src: parsed.url.href }
    : { ok: false, error: AUDIO_URL_ERROR };
}

/** An iframe address the site accepts: https on one of the embed hosts. */
export function isEmbedSrc(src: string): boolean {
  try {
    const url = new URL(src);
    return (
      url.protocol === "https:" &&
      (EMBED_HOSTS as readonly string[]).includes(url.hostname)
    );
  } catch {
    return false;
  }
}
