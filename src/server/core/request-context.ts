import "server-only";
import { headers } from "next/headers";
import { env } from "@/env";
import { clientIp } from "@/lib/client-ip";

/** The visitor's address, as the last proxy we trust saw it; "unknown" when there is none. */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  return clientIp((name) => h.get(name), {
    vercel: env.VERCEL_ENV !== undefined,
    proxies: env.TRUSTED_PROXIES,
  });
}

export async function getUserAgent(): Promise<string | null> {
  const ua = (await headers()).get("user-agent");
  return ua ? ua.slice(0, 512) : null;
}
