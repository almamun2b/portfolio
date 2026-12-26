import { describe, expect, it, vi } from "vitest";
import {
  fromDataUri,
  WaitingFiles,
} from "@/components/ui/rich-text/waiting-files";

describe("files that wait for the post to be saved", () => {
  it("gives new addresses on coming back, and shares a block copied to the other language", () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const bengali = new WaitingFiles();
    const english = new WaitingFiles();
    bengali.open();
    english.open();
    const file = new File(["x"], "a.png", { type: "image/png" });
    const url = bengali.add("up-1", file);
    expect(english.get("up-1")?.file).toBe(file);

    bengali.close();
    expect(revoke).toHaveBeenCalledWith(url);
    bengali.open();
    expect(bengali.get("up-1")?.url).toMatch(/^blob:/);
    expect(bengali.get("up-1")?.url).not.toBe(url);

    // Sent once, it is never sent again.
    bengali.keep("up-1", { id: "m1", src: "/media/public/a.png", alt: "" });
    expect(bengali.get("nothing")).toBeUndefined();
    expect(english.stored("up-1")?.id).toBe("m1");
  });

  it("reads a picture written into pasted text, and refuses a damaged one", () => {
    const file = fromDataUri("data:image/webp;base64,eA==", "team.photo.png");
    expect([file.name, file.type, file.size]).toEqual([
      "team.photo.webp",
      "image/webp",
      1,
    ]);
    expect(() => fromDataUri("data:oops", "a")).toThrow();
  });
});
