import { describe, expect, it } from "vitest";
import { formatDuration } from "@/lib/format";
import {
  buildTempKey,
  isPrivateMediaUrl,
  mediaUrl,
  ownsKey,
  parseKey,
} from "@/lib/media/pathname";
import { checkMediaFile, mediaRule } from "@/lib/media/rules";
import { matchesSignature } from "@/lib/media/signature";
import { updateStorageSchema } from "@/lib/schemas/settings";
import {
  defaultDriver,
  MEDIA_DRIVERS,
  storagePrefix,
  storageProblem,
} from "@/lib/media/storage-config";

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
  const build = (name: string, extra: { prefix?: string } = {}) =>
    buildTempKey({
      prefix: "preview",
      visibility: "PUBLIC",
      name,
      extension: "png",
      random: "abc123",
      now: new Date("2026-02-03T00:00:00Z"),
      ...extra,
    });

  it("are safe, dated and start in tmp/", () => {
    expect(build("../../My Photo (1).PNG")).toBe(
      "preview/tmp/public/2026/02/my-photo-1-abc123.png",
    );
    expect(build("ছবি.png", { prefix: "" })).toBe(
      "tmp/public/2026/02/file-abc123.png",
    );
    expect(build("x".repeat(300)).length).toBeLessThan(120);
  });

  it("say where the checked file goes and who may open it", () => {
    expect(parseKey(build("a.png"))).toMatchObject({
      prefix: "preview",
      temporary: true,
      finalKey: "preview/public/2026/02/a-abc123.png",
      visibility: "PUBLIC",
      rule: { kind: "IMAGE" },
    });
    expect(parseKey("private/2026/02/cv-1.pdf")).toMatchObject({
      prefix: "",
      temporary: false,
      finalKey: "private/2026/02/cv-1.pdf",
      visibility: "PRIVATE",
      rule: { kind: "DOCUMENT" },
    });
  });

  it("belong to one site", () => {
    const owns = (key: string, prefix: string) => {
      const parsed = parseKey(key);
      return parsed !== null && ownsKey(parsed, prefix);
    };
    const live = "production/public/2026/02/a-1.png";
    expect(owns(live, "production")).toBe(true);
    expect(owns(live, "preview")).toBe(false);
    // A folder on disk is one site's own, whatever was copied into it.
    expect(owns(live, "")).toBe(true);
    // Copied from a folder into a shared store.
    expect(owns("public/2026/02/a-1.png", "production")).toBe(true);
    expect(owns("public/2026/02/a-1.png", "preview")).toBe(false);
  });

  it.each([
    "preview/Private/2026/02/a.png",
    "preview/private/private/2026/02/a.png",
    "preview/private/../2026/02/a.png",
    "preview/../production/public/2026/02/a.png",
    "public/2026/02/../../a.png",
    "/public/2026/02/a.png",
    "public/tmp/2026/02/a.png",
    "tmp/tmp/public/2026/02/a.png",
    "tmp/preview/public/2026/02/a.png",
    "private/public/2026/02/a.png",
    "local/2026/02/a.png",
    "public/2026/02/a.html",
    "public/2026/02/a/b.png",
    "public/2026/02/a.png\n",
    "public/2026/02/a.png.part",
  ])("can't be tricked by %j", (key) => {
    expect(parseKey(key)).toBeNull();
  });

  it("tell a private address from any other", () => {
    const hidden = mediaUrl("production/private/2026/02/a-1.png");
    expect(isPrivateMediaUrl(hidden)).toBe(true);
    expect(isPrivateMediaUrl(`https://me.test${hidden}`)).toBe(true);
    expect(isPrivateMediaUrl(mediaUrl("public/2026/02/a-1.png"))).toBe(false);
    expect(isPrivateMediaUrl("https://a.test/private/a.png")).toBe(false);
  });
});

describe("which store is used", () => {
  const env = (extra: Partial<Parameters<typeof defaultDriver>[0]> = {}) => ({
    MEDIA_DRIVER: undefined,
    MEDIA_PREFIX: undefined,
    BLOB_STORE_ID: undefined,
    BLOB_READ_WRITE_TOKEN: undefined,
    CLOUDINARY_URL: undefined,
    VERCEL_ENV: undefined,
    NODE_ENV: "development" as const,
    ...extra,
  });

  it("is the disk, except on Vercel or when told otherwise", () => {
    expect(defaultDriver(env())).toBe("disk");
    // A token alone changes nothing: MEDIA_DRIVER decides.
    expect(defaultDriver(env({ BLOB_READ_WRITE_TOKEN: "t" }))).toBe("disk");
    expect(defaultDriver(env({ VERCEL_ENV: "production" }))).toBe(
      "vercel-blob",
    );
    expect(defaultDriver(env({ MEDIA_DRIVER: "cloudinary" }))).toBe(
      "cloudinary",
    );
  });

  it("names the variable that is missing", () => {
    const live = env({ VERCEL_ENV: "production" });
    expect(storageProblem("disk", env())).toBeNull();
    expect(storageProblem("disk", live)).toMatch(/temporary/);
    expect(storageProblem("vercel-blob", env())).toMatch(
      /BLOB_READ_WRITE_TOKEN/,
    );
    expect(storageProblem("vercel-blob", live)).toMatch(/BLOB_STORE_ID/);
    expect(
      storageProblem("vercel-blob", { ...live, BLOB_STORE_ID: "store_1" }),
    ).toBeNull();
    // Off Vercel nobody signs us in, so the id is not enough.
    expect(
      storageProblem("vercel-blob", env({ BLOB_STORE_ID: "store_1" })),
    ).toMatch(/BLOB_READ_WRITE_TOKEN/);
    expect(storageProblem("cloudinary", env())).toMatch(/CLOUDINARY_URL/);
  });

  it("can only be one we know when chosen in Settings", () => {
    const choose = (mediaDriver: unknown) =>
      updateStorageSchema.safeParse({ mediaDriver }).success;
    expect(MEDIA_DRIVERS.every(choose)).toBe(true);
    expect(choose("s3")).toBe(false);
    expect(choose(undefined)).toBe(false);
  });

  it("keeps environments apart in a shared store", () => {
    expect(storagePrefix("disk", env())).toBe("");
    expect(storagePrefix("vercel-blob", env({ VERCEL_ENV: "preview" }))).toBe(
      "preview",
    );
    expect(storagePrefix("cloudinary", env())).toBe("development");
    expect(storagePrefix("disk", env({ MEDIA_PREFIX: "mine" }))).toBe("mine");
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
  it("writes lengths as a player does", () => {
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3723)).toBe("1:02:03");
  });
});
