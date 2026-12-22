import { describe, expect, it } from "vitest";
import { formatDuration } from "@/lib/format";
import { buildPathname, ownPathnameRule } from "@/lib/media/pathname";
import { checkMediaFile, mediaRule } from "@/lib/media/rules";
import { matchesSignature } from "@/lib/media/signature";
import { blobHost } from "@/lib/media/store-host";

const bytes = (text: string) =>
  Uint8Array.from(text, (char) => char.charCodeAt(0));

describe("what the library accepts", () => {
  it("reads the type from the name, in any case", () => {
    expect(mediaRule("Photo.JPEG")).toMatchObject({
      extension: "jpg",
      kind: "IMAGE",
      mimeType: "image/jpeg",
    });
  });

  it.each(["logo.svg", "page.html", "run.exe", "noextension", "a.png.js"])(
    "refuses %s",
    (name) => {
      expect(mediaRule(name)).toBeNull();
      expect(checkMediaFile({ name, type: "", size: 10 })).toMatch(/allowed/);
    },
  );

  it("has a size limit per kind and can be narrowed to one kind", () => {
    const big = { name: "a.png", type: "image/png", size: 10_000_001 };
    expect(checkMediaFile(big)).toMatch(/Too large/);
    expect(checkMediaFile({ ...big, size: 5 })).toBeNull();
    expect(checkMediaFile({ ...big, size: 5 }, ["VIDEO"])).toMatch(/allowed/);
  });
});

describe("names in the store", () => {
  const now = new Date("2026-02-03T00:00:00Z");
  const build = (name: string) =>
    buildPathname({
      environment: "preview",
      name,
      extension: "png",
      random: "abc123",
      now,
    });

  it("are safe, dated and start with the environment", () => {
    expect(build("../../My Photo (1).PNG")).toBe(
      "preview/2026/02/my-photo-1-abc123.png",
    );
    expect(build("ছবি.png")).toBe("preview/2026/02/file-abc123.png");
    expect(build("x".repeat(300)).length).toBeLessThan(120);
  });

  it("belong to one environment only", () => {
    expect(ownPathnameRule(build("a.png"), "preview")?.kind).toBe("IMAGE");
    expect(ownPathnameRule(build("a.png"), "production")).toBeNull();
  });

  it("say who may open the file", () => {
    const hidden = buildPathname({
      environment: "preview",
      visibility: "PRIVATE",
      name: "cv.pdf",
      extension: "pdf",
      random: "abc123",
      now,
    });
    expect(hidden).toBe("preview/private/2026/02/cv-abc123.pdf");
    expect(ownPathnameRule(hidden, "preview")?.visibility).toBe("PRIVATE");
    expect(ownPathnameRule(build("a.png"), "preview")?.visibility).toBe(
      "PUBLIC",
    );
    expect(ownPathnameRule(hidden, "production")).toBeNull();
  });

  it.each([
    "preview/Private/2026/02/a.png",
    "preview/private/private/2026/02/a.png",
    "preview/private/../2026/02/a.png",
    "preview/../production/2026/02/a.png",
    "preview/2026/02/../../a.png",
    "/preview/2026/02/a.png",
    "preview/2026/02/a.html",
    "preview/2026/02/a/b.png",
    "preview/2026/02/a.png\n",
  ])("can't be tricked by %j", (pathname) => {
    expect(ownPathnameRule(pathname, "preview")).toBeNull();
  });
});

describe("the content must match the name", () => {
  it.each([
    ["jpg", "\xff\xd8\xff\xe0"],
    ["png", "\x89PNG\r\n\x1a\n"],
    ["webp", "RIFF\0\0\0\0WEBP"],
    ["gif", "GIF89a"],
    ["avif", "\0\0\0\x20ftypavif\0\0\0\0"],
    ["mp4", "\0\0\0\x20ftypisom\0\0\0\0"],
    ["m4a", "\0\0\0\x20ftypM4A \0\0\0\0"],
    ["mp3", "ID3\x04"],
    ["pdf", "%PDF-1.7"],
    ["docx", "PK\x03\x04"],
    ["txt", "hello"],
  ] as const)("accepts a real %s", (extension, start) => {
    expect(matchesSignature(bytes(start), extension)).toBe(true);
  });

  it("refuses a web page or a program with another name", () => {
    for (const extension of ["jpg", "png", "mp4", "pdf", "docx"] as const) {
      expect(matchesSignature(bytes("<html><script>"), extension)).toBe(false);
      expect(matchesSignature(bytes("MZ\x90\0"), extension)).toBe(false);
    }
    expect(matchesSignature(bytes("MZ\x90\0"), "txt")).toBe(false);
    expect(matchesSignature(new Uint8Array(), "txt")).toBe(false);
  });

  it("tells a picture from a video that uses the same container", () => {
    const avif = bytes("\0\0\0\x20ftypavif\0\0\0\0");
    expect(matchesSignature(avif, "mp4")).toBe(false);
  });
});

describe("helpers", () => {
  it("finds the public host of a Blob store from its token", () => {
    expect(blobHost("vercel_blob_rw_AbC123_secret")).toBe(
      "abc123.public.blob.vercel-storage.com",
    );
    expect(blobHost(undefined)).toBeNull();
  });

  it("writes lengths as a player does", () => {
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3723)).toBe("1:02:03");
  });
});
