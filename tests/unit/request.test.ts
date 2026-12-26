import { describe, expect, it } from "vitest";
import { clientIp } from "@/lib/client-ip";
import { assertSameOrigin, readBody } from "@/server/core/http/request";

const from =
  (headers: Record<string, string>) =>
  (name: string): string | null =>
    headers[name] ?? null;

describe("clientIp", () => {
  const own = { vercel: false, proxies: 1 };

  it("takes the address our proxy saw, not the one the visitor claims", () => {
    const header = from({ "x-forwarded-for": "1.2.3.4, 203.0.113.7" });
    expect(clientIp(header, own)).toBe("203.0.113.7");
    expect(clientIp(header, { ...own, proxies: 2 })).toBe("1.2.3.4");
  });

  it("follows Vercel's own header there", () => {
    const header = from({
      "x-vercel-forwarded-for": "203.0.113.7",
      "x-forwarded-for": "1.2.3.4",
    });
    expect(clientIp(header, { vercel: true, proxies: 1 })).toBe("203.0.113.7");
  });

  it("reads ports and IPv6, and refuses what is no address", () => {
    const ip = (value: string) =>
      clientIp(from({ "x-forwarded-for": value }), own);
    expect(ip("203.0.113.7:4711")).toBe("203.0.113.7");
    expect(ip("[2001:db8::1]:80")).toBe("2001:db8::1");
    expect(ip("::ffff:127.0.0.1")).toBe("127.0.0.1");
    expect(ip("<script>")).toBe("unknown");
    expect(clientIp(from({}), own)).toBe("unknown");
  });
});

describe("requests to the API", () => {
  const post = (headers: Record<string, string>, body = "{}") =>
    new Request("https://site.test/api/x", {
      method: "POST",
      headers: { host: "site.test", ...headers },
      body,
    });

  it("refuses a foreign, hidden or unreadable origin with 403", () => {
    for (const origin of ["https://evil.test", "null", "not a url"])
      expect(() => {
        assertSameOrigin(post({ origin }));
      }).toThrow(expect.objectContaining({ statusCode: 403 }));
    expect(() => {
      assertSameOrigin(post({ origin: "https://site.test" }));
    }).not.toThrow();
  });

  it("stops reading a body that is too large, whatever its header says", async () => {
    await expect(readBody(post({}, '{"a":1}'))).resolves.toEqual({ a: 1 });
    await expect(readBody(post({}, `"${"x".repeat(50)}"`), 40)).rejects.toThrow(
      expect.objectContaining({ statusCode: 413 }),
    );
    await expect(readBody(post({}, "{nope"))).rejects.toThrow(
      expect.objectContaining({ statusCode: 400 }),
    );
  });
});
