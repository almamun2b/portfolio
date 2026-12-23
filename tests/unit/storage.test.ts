import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  assetOf,
  cloudinaryStorage,
  parseCloudinaryUrl,
} from "@/server/core/storage/cloudinary";
import { diskStorage } from "@/server/core/storage/disk";
import { copyFile } from "@/server/modules/media/media.copy";
import { PNG, storageContract, streamOf } from "../storage/contract";

describe("copying a file to another store", () => {
  const folders = [0, 1].map(() => mkdtempSync(path.join(tmpdir(), "copy-")));
  afterAll(() => {
    for (const folder of folders) rmSync(folder, { recursive: true });
  });
  const [from, to] = folders.map((folder) => diskStorage(folder)) as [
    ReturnType<typeof diskStorage>,
    ReturnType<typeof diskStorage>,
  ];
  const file = (name: string, size = PNG.length) => ({
    pathname: `private/2026/12/${name}.png`,
    mimeType: "image/png",
    size,
  });

  it("keeps the original, and does nothing the second time", async () => {
    const one = file("one-1");
    await from.write(one.pathname, streamOf(PNG), one.mimeType);
    expect(await copyFile(from, to, one)).toBe("copied");
    expect(await to.stat(one.pathname)).toBe(PNG.length);
    expect(await from.stat(one.pathname)).toBe(PNG.length);
    expect(await copyFile(from, to, one)).toBe("present");
  });

  it("fails when the file is gone or only part of it arrives", async () => {
    await expect(copyFile(from, to, file("gone-1"))).rejects.toThrow("missing");
    const cut = file("cut-1", PNG.length + 1);
    await from.write(cut.pathname, streamOf(PNG), cut.mimeType);
    await expect(copyFile(from, to, cut)).rejects.toThrow("bytes arrived");
  });
});

describe("the folder on disk", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "media-"));
  afterAll(() => {
    rmSync(folder, { recursive: true });
  });
  const disk = diskStorage(folder);
  const key = "tmp/public/2026/12/a-1.png";

  storageContract(disk, "", (name, bytes) =>
    disk.receive(name, streamOf(bytes), bytes.length),
  );

  it("sends the browser to this site", async () => {
    expect(
      await disk.uploadRequest(key, { mimeType: "image/png", size: 1 }),
    ).toEqual({ method: "PUT", url: `/api/media/upload/${key}` });
  });

  it("keeps nothing of a file that is too large", async () => {
    await expect(
      disk.receive(key, streamOf(PNG), PNG.length - 1),
    ).rejects.toThrow(/too large/);
    expect(readdirSync(path.dirname(path.join(folder, key)))).toEqual([]);
  });

  it("reads a part of a file, both ends included", async () => {
    await disk.receive(key, streamOf(PNG), PNG.length);
    const part = await new Response(
      disk.readRange?.(key, 1, 3) as BodyInit,
    ).text();
    expect(part).toBe("PNG");
    await disk.remove(key);
  });
});

describe("Cloudinary", () => {
  it("names a file the way its resource type wants", () => {
    expect(assetOf("production/public/2026/12/a-1.png")).toEqual({
      resource_type: "image",
      public_id: "production/public/2026/12/a-1",
      format: "png",
    });
    expect(assetOf("private/2026/12/song-1.mp3")).toMatchObject({
      resource_type: "video",
      public_id: "private/2026/12/song-1",
    });
    expect(assetOf("private/2026/12/cv-1.pdf")).toEqual({
      resource_type: "raw",
      public_id: "private/2026/12/cv-1.pdf",
      format: "",
    });
    expect(() => assetOf("../secret")).toThrow();
  });

  it("reads the account from its address", () => {
    expect(parseCloudinaryUrl("cloudinary://123:s-e_c@my-cloud")).toEqual({
      cloud_name: "my-cloud",
      api_key: "123",
      api_secret: "s-e_c",
    });
  });

  it("signs an upload without giving the secret away", async () => {
    const request = await cloudinaryStorage(
      "cloudinary://123:top-secret@my-cloud",
    ).uploadRequest("production/tmp/private/2026/12/a-1.png", {
      mimeType: "image/png",
      size: 10,
    });
    expect(request).toMatchObject({
      method: "POST",
      url: "https://api.cloudinary.com/v1_1/my-cloud/image/upload",
      fields: {
        type: "authenticated",
        public_id: "production/tmp/private/2026/12/a-1",
        allowed_formats: "png",
        overwrite: "false",
        signature: expect.stringMatching(/^[0-9a-f]{40,}$/) as string,
      },
    });
    expect(JSON.stringify(request)).not.toContain("top-secret");
  });
});
