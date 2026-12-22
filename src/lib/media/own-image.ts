import { env } from "@/env";
import { blobHost } from "./store-host";

const host = blobHost(env.BLOB_READ_WRITE_TOKEN);

/**
 * Whether Next's image optimizer accepts an address: a file of this site, or
 * one in our own media store (`images.remotePatterns` in next.config.ts). Any
 * other image must be `unoptimized`, or <Image> throws. Server only.
 */
export function isOwnImage(src: string): boolean {
  if (src.startsWith("/")) return true;
  return host !== null && URL.canParse(src) && new URL(src).hostname === host;
}
