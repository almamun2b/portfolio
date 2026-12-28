import "server-only";
import { env } from "@/env";
import { OWNER_NAME } from "@/lib/owner";

// Site-wide constants that aren't content (content lives in src/content and
// is read through the DAL).
export const site = {
  name: OWNER_NAME,
  title: `${OWNER_NAME} · Full-Stack Software Engineer`,
  url: env.SITE_URL,
  locale: "en_US",
  twitter: "@almamun2b",
  googleSiteVerification: "FrEB4FD5CYUogdl7GrnSGBmkcKr7RVWz2hUtWjTFojU",
} as const;

/**
 * The site-wide description. `years` comes from getCareerStats() so the
 * number is derived from the content, never typed in.
 */
export const siteDescription = (years: number) =>
  `Full-stack software engineer with ${String(years)}+ years building production web apps with React, Next.js, Vue/Nuxt, Node.js, Express, PostgreSQL, and Shopify. Currently at Xubitar.`;

export const absoluteUrl = (path = "/") =>
  new URL(path, `${site.url}/`).toString();
