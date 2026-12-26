import { isIP } from "node:net";

/** "203.0.113.7:4711", "[2001:db8::1]:80" and "::ffff:203.0.113.7" as the bare address; null for anything else. */
function addressOf(value: string | undefined): string | null {
  const text = (value ?? "").trim();
  const bare = /^\[([^\]]+)\](?::\d+)?$/.exec(text)?.[1] ?? text;
  const plain = bare
    .replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, "$1")
    .replace(/^::ffff:(?=\d+\.)/i, "");
  return isIP(plain) ? plain : null;
}

/**
 * The visitor's address. A visitor can send any `x-forwarded-for` they like,
 * and each proxy adds the address it saw at the END of it, so only the last
 * `proxies` entries are true: the visitor is the first of those. Vercel writes
 * a header of its own that nobody else can.
 */
export function clientIp(
  header: (name: string) => string | null,
  { vercel, proxies }: { vercel: boolean; proxies: number },
): string {
  if (vercel) {
    const own = header("x-vercel-forwarded-for") ?? header("x-forwarded-for");
    return addressOf(own?.split(",")[0]) ?? "unknown";
  }
  const hops = (header("x-forwarded-for") ?? "").split(",").filter(Boolean);
  return addressOf(hops.at(-Math.min(proxies, hops.length || 1))) ?? "unknown";
}
