import type { MetadataRoute } from "next";
import { env } from "@/env";
import { absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // A preview is a copy of the site, and must not compete with it.
  if (env.VERCEL_ENV !== undefined && env.VERCEL_ENV !== "production")
    return { rules: { userAgent: "*", disallow: "/" } };
  return {
    // Without a slash at the end, so that /admin itself is meant too.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
