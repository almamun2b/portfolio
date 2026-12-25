import { describe, expect, it } from "vitest";
import { formatDuration } from "@/lib/format";
import {
  buildTempKey,
  fileNameOf,
  freeName,
  isPrivateMediaUrl,
  keyUnder,
  mediaUrl,
  parseKey,
  partsOf,
} from "@/lib/media/pathname";
import { checkMediaFile, mediaRule, titleOf } from "@/lib/media/rules";
import { matchesSignature } from "@/lib/media/signature";
import { mediaBodySchema, mediaIdsSchema } from "@/lib/schemas/media";
import { updateStorageSchema } from "@/lib/schemas/settings";
import {
  defaultDriver,
  MEDIA_DRIVERS,
  ownsFile,
  siteEnvironment,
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
  const build = (name: string, prefix = "portfolio") =>
    buildTempKey({
      prefix,
      visibility: "PUBLIC",
      name,
      extension: "png",
      random: "abc123",
      now: new Date("2026-02-03T00:00:00Z"),
    });

  it("are safe, dated and start in tmp/", () => {
    expect(build("../../My Photo (1).PNG")).toBe(
      "portfolio/tmp/public/2026/02/my-photo-1-abc123.png",
    );
    expect(build("ছবি.png", "")).toBe("tmp/public/2026/02/file-abc123.png");
    expect(build("x".repeat(300)).length).toBeLessThan(120);
  });

  it("say where the checked file goes and who may open it", () => {
    expect(parseKey(build("a.png"))).toMatchObject({
      prefix: "portfolio",
      temporary: true,
      finalKey: "portfolio/public/2026/02/a-abc123.png",
      path: "public/2026/02/a-abc123.png",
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

  it("change folder without changing the rest", () => {
    const path = "private/2026/02/a-1.png";
    expect(keyUnder("portfolio", `production/${path}`)).toBe(
      `portfolio/${path}`,
    );
    expect(keyUnder("portfolio", path)).toBe(`portfolio/${path}`);
    expect(keyUnder("", `portfolio/${path}`)).toBe(path);
    expect(() => keyUnder("portfolio", "../secret")).toThrow();
  });

  it("may still start with a site's name in older files", () => {
    expect(parseKey("production/private/2026/02/a-1.png")).toMatchObject({
      prefix: "production",
      visibility: "PRIVATE",
    });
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

describe("file names", () => {
  it.each([
    ["Designer.png", "designer"],
    ["My photo (1).JPG", "my-photo-1"],
    ["Café – menu.pdf", "cafe-menu"],
    ["team-photo", "team-photo"],
    // Only an extension we know is one.
    ["report.v2", "report-v2"],
    ["Envelope আর header-এর তফাত.png", "envelope-header"],
  ])("makes %j into %j", (name, expected) => {
    expect(fileNameOf(name)).toBe(expected);
  });

  it("needs a letter or digit an address can hold", () => {
    expect(fileNameOf("ছবি.png")).toBeNull();
    expect(fileNameOf("---")).toBeNull();
    expect(fileNameOf("x".repeat(300))).toHaveLength(60);
  });

  it("take the first number that is free", () => {
    const free = (name: string, ...taken: string[]) =>
      freeName(name, new Set(taken));
    expect(free("designer")).toBe("designer");
    expect(free("designer", "designer")).toBe("designer-1");
    expect(free("designer", "designer", "designer-1")).toBe("designer-2");
    // A gap is filled.
    expect(free("designer", "designer", "designer-2")).toBe("designer-1");
    // Another one of a numbered file goes on counting…
    expect(free("designer-1", "designer", "designer-1")).toBe("designer-2");
    // …even when the first one is not in the way, as when that is renamed…
    expect(
      freeName("a-1", new Set(["a-1", "a-2"]), new Set(["a", "a-1", "a-2"])),
    ).toBe("a-3");
    // …but a number that belongs to the name stays.
    expect(free("iphone-15", "iphone-15")).toBe("iphone-15-1");
    expect(free("team-2024", "team", "team-2024")).toBe("team-2024-1");
  });

  it("are the last part of an address", () => {
    expect(partsOf("/media/public/2026/12/designer-1.png")).toEqual({
      path: "public/2026/12/designer-1",
      folder: "public/2026/12",
      name: "designer-1",
    });
  });

  it("give the library its title", () => {
    expect(titleOf("Boxing Day offer.png")).toBe("Boxing Day offer");
    expect(titleOf("ছবি.png")).toBe("ছবি");
    expect(titleOf(".png")).toBe(".png");
  });
});

describe("what a change to a file may say", () => {
  const parse = (extra: object) =>
    mediaBodySchema.safeParse({ name: "Designer", ...extra });

  it("takes a file name, or leaves it as it is", () => {
    expect(parse({}).success).toBe(true);
    expect(parse({ fileName: "team photo" }).success).toBe(true);
    const refused = parse({ fileName: "ছবি" });
    expect(refused.success).toBe(false);
    expect(refused.error?.issues[0]?.path).toEqual(["fileName"]);
  });

  it("takes a replacement as a form sends it", () => {
    const sent = {
      pathname: "tmp/public/2026/12/a-1.png",
      driver: "disk",
      name: "a.png",
      fingerprint: `web:${"a".repeat(64)}`,
    };
    expect(parse({ replacement: JSON.stringify(sent) }).data).toMatchObject({
      replacement: sent,
    });
    expect(parse({ replacement: "" }).data?.replacement).toBeUndefined();
    expect(parse({ replacement: "{" }).success).toBe(false);
    const forged = { ...sent, fingerprint: "web:1" };
    expect(parse({ replacement: forged }).success).toBe(false);
  });

  it("deletes up to a page of files, each once", () => {
    const parseIds = (ids: string[]) => mediaIdsSchema.safeParse({ ids });
    expect(parseIds(["a", "b", "a"]).data?.ids).toEqual(["a", "b"]);
    expect(parseIds([]).success).toBe(false);
    expect(
      parseIds(Array.from({ length: 101 }, (_, i) => `id${String(i)}`)).success,
    ).toBe(false);
  });
});

describe("which store is used", () => {
  const env = (extra: Partial<Parameters<typeof defaultDriver>[0]> = {}) => ({
    MEDIA_DRIVER: undefined,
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

  it("keeps the project's files in its own folder of a cloud store", () => {
    const mine = { MEDIA_PREFIX: "portfolio" };
    expect(MEDIA_DRIVERS.map((driver) => storagePrefix(driver, mine))).toEqual(
      MEDIA_DRIVERS.map((driver) => (driver === "disk" ? "" : "portfolio")),
    );
    // Not set: public/ and private/ are at the top of the store.
    expect(storagePrefix("vercel-blob", { MEDIA_PREFIX: "" })).toBe("");
  });

  it("lets no site delete another one's files", () => {
    const here = (extra: Parameters<typeof env>[0]) =>
      siteEnvironment(env(extra));
    const live = here({ VERCEL_ENV: "production" });
    const preview = here({ VERCEL_ENV: "preview" });
    const owns = (environment: string | null, site: string) =>
      ownsFile({ driver: "vercel-blob", environment }, site);
    expect(owns("production", live)).toBe(true);
    expect(owns("production", preview)).toBe(false);
    expect(owns("production", here({}))).toBe(false);
    expect(owns("preview", preview)).toBe(true);
    // Copied from a folder on disk into a shared store.
    expect(owns(null, live)).toBe(true);
    expect(owns(null, preview)).toBe(false);
    // A folder is one site's own, whatever was copied into it.
    expect(ownsFile({ driver: "disk", environment: "production" }, "x")).toBe(
      true,
    );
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
