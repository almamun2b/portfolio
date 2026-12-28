import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const load = (secret: string) => {
  vi.stubEnv("AUTH_SECRET", secret);
  vi.resetModules();
  return import("@/server/core/secret-box");
};
const SECRET = "a-secret-that-is-long-enough-for-the-check-0001";
const OTHER = "a-secret-that-is-long-enough-for-the-check-0002";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sealed secrets", () => {
  it("opens with the same secret and name, and never looks the same twice", async () => {
    const { seal, unseal } = await load(SECRET);
    const sealed = seal("sk-test-1234", "aiKey.openai");
    expect(sealed).not.toContain("1234");
    expect(seal("sk-test-1234", "aiKey.openai")).not.toBe(sealed);
    expect(unseal(sealed, "aiKey.openai")).toBe("sk-test-1234");
  });

  it("stays shut under another name, when changed, or when it is nonsense", async () => {
    const { seal, unseal } = await load(SECRET);
    const sealed = seal("sk-test-1234", "aiKey.openai");
    const [version, iv = "", tag, data] = sealed.split(".");
    expect(unseal(sealed, "aiKey.groq")).toBeNull();
    expect(
      unseal(
        [
          version,
          iv.replace(/^./, (c) => (c === "A" ? "B" : "A")),
          tag,
          data,
        ].join("."),
        "aiKey.openai",
      ),
    ).toBeNull();
    expect(unseal("", "aiKey.openai")).toBeNull();
    expect(unseal("v1.a.b.c", "aiKey.openai")).toBeNull();
  });

  it("stays shut after AUTH_SECRET changed, and seals nothing without one", async () => {
    const sealed = (await load(SECRET)).seal("sk-test-1234", "x");
    expect((await load(OTHER)).unseal(sealed, "x")).toBeNull();
    const without = await load("");
    expect(without.unseal(sealed, "x")).toBeNull();
    expect(() => without.seal("sk-test-1234", "x")).toThrow("AUTH_SECRET");
  });
});
