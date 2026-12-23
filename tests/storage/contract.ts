import { expect, it } from "vitest";
import type { MediaStorage } from "@/server/core/storage/types";

export const PNG = new Uint8Array(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
);
export const PDF = new TextEncoder().encode("%PDF-1.4\n%%EOF\n");

export const streamOf = (bytes: Uint8Array<ArrayBuffer>) =>
  new Blob([bytes]).stream();

const bytesOf = async (body: ReadableStream<Uint8Array> | null) =>
  body
    ? new Uint8Array(await new Response(body as BodyInit).arrayBuffer())
    : null;

/** What every store must do the same way, whatever is behind it. */
export function storageContract(
  storage: MediaStorage,
  /** `<prefix>/` or nothing. */
  prefix: string,
  upload: (
    key: string,
    bytes: Uint8Array<ArrayBuffer>,
    mimeType: string,
  ) => Promise<void>,
) {
  const files = [
    ["png", PNG, "image/png"],
    ["pdf", PDF, "application/pdf"],
  ] as const;

  it.each(files)(
    "takes a %s through tmp/ to its own place",
    async (extension, bytes, mimeType) => {
      const path = `private/2026/12/contract-1.${extension}`;
      const [from, to] = [`${prefix}tmp/${path}`, `${prefix}${path}`];
      await upload(from, bytes, mimeType);
      expect(await storage.stat(from)).toBe(bytes.length);
      expect(await bytesOf(await storage.read(from))).toEqual(bytes);

      await storage.move(from, to);
      expect(await storage.stat(from)).toBeNull();
      expect(await storage.stat(to)).toBe(bytes.length);
      expect(await bytesOf(await storage.read(to))).toEqual(bytes);

      await storage.remove(to);
      expect(await storage.stat(to)).toBeNull();
      // Again, for a delete that is tried twice.
      await storage.remove(to);
    },
  );

  it("answers null for a file that isn't there", async () => {
    const key = `${prefix}public/2026/12/nothing-1.png`;
    expect(await storage.stat(key)).toBeNull();
    expect(await storage.read(key)).toBeNull();
  });

  it("never replaces a file by moving another onto it", async () => {
    const taken = `${prefix}public/2026/12/taken-1.png`;
    const other = `${prefix}tmp/public/2026/12/other-1.png`;
    await storage.write(taken, streamOf(PNG), "image/png");
    await storage.write(other, streamOf(PNG), "image/png");
    await expect(storage.move(other, taken)).rejects.toThrow();
    expect(await storage.stat(taken)).toBe(PNG.length);
    await storage.remove(taken);
    await storage.remove(other);
  });

  it("stores a copy that can be written twice", async () => {
    const key = `${prefix}public/2026/12/copy-1.pdf`;
    await storage.write(key, streamOf(PDF), "application/pdf");
    await storage.write(key, streamOf(PDF), "application/pdf");
    expect(await bytesOf(await storage.read(key))).toEqual(PDF);
    await storage.remove(key);
  });

  if (storage.sweepTemporary)
    it("clears out old uploads and nothing else", async () => {
      const left = `${prefix}tmp/public/2026/12/left-1.png`;
      const kept = `${prefix}public/2026/12/kept-1.png`;
      await storage.write(left, streamOf(PNG), "image/png");
      await storage.write(kept, streamOf(PNG), "image/png");
      const sweep = (olderThan: number) =>
        storage.sweepTemporary?.(prefix.slice(0, -1), new Date(olderThan));
      await sweep(Date.now() - 60 * 60 * 1000);
      expect(await storage.stat(left)).toBe(PNG.length);
      await sweep(Date.now() + 60 * 60 * 1000);
      expect(await storage.stat(left)).toBeNull();
      expect(await storage.stat(kept)).toBe(PNG.length);
      await storage.remove(kept);
    });
}
