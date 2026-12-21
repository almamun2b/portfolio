import { describe, expect, it } from "vitest";
import {
  EMBED_HOSTS,
  isEmbedSrc,
  parseAudioUrl,
  parseImageUrl,
  parseVideoUrl,
} from "@/lib/rich-text/media-url";

const YT = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";

describe("parseImageUrl", () => {
  it("accepts an https address and trims it", () => {
    expect(parseImageUrl("  https://a.test/x.png ")).toEqual({
      ok: true,
      url: "https://a.test/x.png",
    });
  });

  it("reads a missing scheme as https", () => {
    expect(parseImageUrl("a.test/x.png")).toEqual({
      ok: true,
      url: "https://a.test/x.png",
    });
  });

  it.each([
    "",
    "   ",
    "http://a.test/x.png",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "https://",
  ])("rejects %j", (input) => {
    expect(parseImageUrl(input).ok).toBe(false);
  });

  it("rejects an address that is too long", () => {
    expect(parseImageUrl(`https://a.test/${"a".repeat(2000)}`).ok).toBe(false);
  });
});

describe("parseVideoUrl", () => {
  it.each([
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
    "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtu.be/dQw4w9WgXcQ",
    "https://youtu.be/dQw4w9WgXcQ?si=abc",
    "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
    "https://www.youtube.com/live/dQw4w9WgXcQ",
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    "www.youtube.com/watch?v=dQw4w9WgXcQ",
  ])("turns %s into a privacy-friendly YouTube embed", (input) => {
    expect(parseVideoUrl(input)).toEqual({ ok: true, kind: "embed", src: YT });
  });

  it.each([
    ["https://vimeo.com/76979871", "https://player.vimeo.com/video/76979871"],
    [
      "https://www.vimeo.com/76979871",
      "https://player.vimeo.com/video/76979871",
    ],
    [
      "https://player.vimeo.com/video/76979871",
      "https://player.vimeo.com/video/76979871",
    ],
    [
      "https://vimeo.com/76979871/abcdef1234",
      "https://player.vimeo.com/video/76979871?h=abcdef1234",
    ],
    [
      "https://player.vimeo.com/video/76979871?h=abcdef1234",
      "https://player.vimeo.com/video/76979871?h=abcdef1234",
    ],
  ])("turns %s into a Vimeo embed", (input, src) => {
    expect(parseVideoUrl(input)).toEqual({ ok: true, kind: "embed", src });
  });

  it.each([
    "https://a.test/clip.mp4",
    "https://a.test/clip.webm?x=1",
    "https://a.test/a/b.OGV",
  ])("plays the file %s in a video tag", (input) => {
    const result = parseVideoUrl(input);
    expect(result.ok && result.kind).toBe("file");
  });

  it.each([
    "",
    "http://a.test/clip.mp4",
    "javascript:alert(1)",
    "https://www.loom.com/share/abc",
    "https://a.test/page.html",
    "https://youtube.com/watch",
    "https://youtu.be/short",
    "https://vimeo.com/channels/staffpicks",
  ])("rejects %j", (input) => {
    expect(parseVideoUrl(input).ok).toBe(false);
  });
});

describe("parseAudioUrl", () => {
  it.each([
    "https://a.test/episode.mp3",
    "https://a.test/a/b.M4A?token=1",
    "a.test/song.ogg",
    "https://a.test/clip.opus",
    "https://a.test/lossless.flac",
  ])("accepts %j", (input) => {
    const result = parseAudioUrl(input);
    expect(result.ok && result.src.startsWith("https://")).toBe(true);
  });

  it.each([
    "",
    "http://a.test/episode.mp3",
    "javascript:alert(1)",
    "https://a.test/page.html",
    "https://a.test/episode.mp3.html",
    "https://soundcloud.com/artist/track",
    "https://a.test/clip.mp4",
  ])("rejects %j", (input) => {
    expect(parseAudioUrl(input).ok).toBe(false);
  });
});

describe("isEmbedSrc", () => {
  it("accepts only https on an embed host", () => {
    for (const host of EMBED_HOSTS)
      expect(isEmbedSrc(`https://${host}/x`)).toBe(true);
    expect(isEmbedSrc("http://www.youtube-nocookie.com/embed/x")).toBe(false);
    expect(isEmbedSrc("https://evil.test/embed/x")).toBe(false);
    expect(isEmbedSrc("https://www.youtube-nocookie.com.evil.test/x")).toBe(
      false,
    );
    expect(isEmbedSrc("not a url")).toBe(false);
  });
});
