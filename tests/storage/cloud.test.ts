import { describe, expect, it } from "vitest";
import { cloudinaryStorage } from "@/server/core/storage/cloudinary";
import type { MediaStorage } from "@/server/core/storage/types";
import { vercelBlobStorage } from "@/server/core/storage/vercel-blob";
import { env } from "../../src/env-node";
import { PNG, storageContract, streamOf } from "./contract";

// Real stores, in a corner of their own that each run leaves empty.
const prefix = `test-${Date.now().toString(36)}/`;

/** What src/components/media/send-file.ts does in the browser. */
async function send(
  storage: MediaStorage,
  key: string,
  bytes: Uint8Array<ArrayBuffer>,
  mimeType: string,
  announced = bytes.length,
) {
  const { url, method, fields } = await storage.uploadRequest(key, {
    mimeType,
    size: announced,
  });
  let body: Blob | FormData = new Blob([bytes], { type: mimeType });
  if (fields) {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields))
      form.append(name, value);
    form.append("file", body, "file");
    body = form;
  }
  return fetch(url, { method, body });
}

function cloudContract(storage: MediaStorage) {
  storageContract(storage, prefix, async (key, bytes, mimeType) => {
    const response = await send(storage, key, bytes, mimeType);
    expect(response.status, await response.text()).toBeLessThan(300);
  });

  it("gives out links that work alone, and only with their signature", async () => {
    const key = `${prefix}private/2026/12/link-1.png`;
    await storage.write(key, streamOf(PNG), "image/png");
    const link = (await storage.temporaryUrl?.(key)) ?? "";
    const whole = await fetch(link);
    expect(new Uint8Array(await whole.arrayBuffer())).toEqual(PNG);
    // Players ask for parts to skip through a video.
    const part = await fetch(link, { headers: { Range: "bytes=1-3" } });
    expect([part.status, await part.text()]).toEqual([206, "PNG"]);
    const { origin, pathname } = new URL(link);
    expect((await fetch(origin + pathname)).status).toBeGreaterThanOrEqual(400);
    await storage.remove(key);
  });
}

describe.skipIf(!env.BLOB_READ_WRITE_TOKEN)("Vercel Blob", () => {
  const blob = vercelBlobStorage(env.BLOB_READ_WRITE_TOKEN);
  cloudContract(blob);

  it("refuses more bytes than were announced", async () => {
    const key = `${prefix}tmp/public/2026/12/limit-1.png`;
    const answer = await send(blob, key, PNG, "image/png", PNG.length - 1);
    expect(answer.status).toBeGreaterThanOrEqual(400);
    expect(await blob.stat(key)).toBeNull();
  });
});

describe.skipIf(!env.CLOUDINARY_URL)("Cloudinary", () => {
  cloudContract(
    cloudinaryStorage(env.CLOUDINARY_URL ?? "cloudinary://0:0@none"),
  );
});
