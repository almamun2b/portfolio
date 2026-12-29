import type { NextConfig } from "next";
import { env } from "./src/env";
import { UPLOAD_ORIGINS } from "./src/lib/media/storage-config";
import { OWNER_NAME } from "./src/lib/owner";
import { EMBED_HOSTS } from "./src/lib/rich-text/media-url";

const root = import.meta.dirname;

// Static security headers (ARCHITECTURE.md §11). Every page is static, so the
// CSP is a static policy ('unsafe-inline' for Next's inline bootstrap
// scripts) rather than a per-request nonce. tests/e2e/smoke.spec.ts fails when
// a page asks for something it doesn't allow.
const csp = (frameAncestors: "'none'" | "'self'") =>
  [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    // Pictures and videos the author adds by web address (blog posts) come from any https site; players only from
    // the embed hosts the editor and the sanitizer allow.
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    `frame-src 'self' ${EMBED_HOSTS.map((host) => `https://${host}`).join(" ")}`,
    "font-src 'self'",
    // The browser sends media files straight to the store chosen in Settings.
    ["connect-src 'self'", ...UPLOAD_ORIGINS].join(" "),
    "worker-src 'self' blob:",
    `frame-ancestors ${frameAncestors}`,
    "base-uri 'self'",
    "form-action 'self' mailto:",
    "object-src 'none'",
    // Not on a site served over http (a local production build).
    ...(env.SITE_URL.startsWith("https:") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

const cspHeader = (frameAncestors: "'none'" | "'self'") => ({
  key: "Content-Security-Policy",
  value: csp(frameAncestors),
});

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

// URLs of the previous portfolio (still indexed and linked from old CVs) →
// their pages here, plus slugs renamed before launch. Specific rules come
// before the `/project/:slug` catch-all.
const legacyRedirects = [
  ["/about-me", "/about"],
  ["/contact-me", "/contact"],
  ["/project", "/projects"],
  [
    "/project/full-stack-starter-templates",
    "/projects/nextjs-starter-template",
  ],
  [
    "/project/ai-website-marketing-generator",
    "/projects/ai-go-to-market-platform",
  ],
  [
    "/project/now-health-international-health-insurance",
    "/projects/now-health",
  ],
  ["/project/:slug", "/projects/:slug"],
  ["/projects/fullstack-starter-kit", "/projects/nextjs-starter-template"],
  ["/projects/lead-enrichment-pipeline", "/projects/linkedin-lead-generation"],
  ["/projects/contact-discovery-cli", "/projects/website-email-scraper"],
  ["/mamun.pdf", "/resume.pdf"],
  ["/terms-conditions", "/terms-and-conditions"],
  // iOS asks for this path when a page doesn't name its touch icon.
  ["/apple-touch-icon.png", "/apple-icon.png"],
] as const;

const hsts = {
  key: "Strict-Transport-Security",
  value: "max-age=63072000; includeSubDomains; preload",
};

// Dev needs eval for React Refresh, so the CSP and HSTS are production-only.
const isDev = env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: root,
  // Read by path, which the build can miss (media.controller.ts).
  outputFileTracingIncludes: { "/resume.pdf": ["./src/assets/resume.pdf"] },
  turbopack: { root },
  poweredByHeader: false,
  // The credit in the code of every moving background (src/types/credit.d.ts).
  compiler: { define: { __CREDIT__: `© ${OWNER_NAME} · ${env.SITE_URL}` } },
  typedRoutes: true,
  // "use cache" + cacheTag/cacheLife replace unstable_cache (Next 16). Reads
  // cached this way are expired by tag from the mutations that change them.
  cacheComponents: true,
  // Links prefetch a route's shared App Shell (static + cached content).
  partialPrefetching: true,
  experimental: {
    // Check for instant navigation only where a page asks for it (`instant =
    // true` on the public pages without a [slug]). The admin's boundary is
    // skipped on the server on purpose (components/admin/loading-boundary.tsx),
    // which the check can't see.
    instantInsights: { validationLevel: "manual-warning" },
  },
  cacheLife: {
    // Admin lists and stats: tags drive freshness (updateTag/revalidateTag in
    // the mutation); the timers are only a safety net.
    admin: { stale: 60, revalidate: 3600, expire: 86400 },
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  headers() {
    return [
      {
        source: "/:path*",
        headers: isDev
          ? securityHeaders
          : [...securityHeaders, hsts, cspHeader("'none'")],
      },
      {
        // Uploaded files: the library shows PDFs in a frame.
        source: "/media/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          ...(isDev ? [] : [cspHeader("'self'")]),
        ],
      },
    ];
  },
  redirects() {
    return [
      ...legacyRedirects.map(([source, destination]) => ({
        source,
        destination,
        permanent: true,
      })),
      // Addresses people type by habit. Not permanent, so browsers don't
      // remember them if these pages ever exist.
      ...[
        ["/login", "/admin/sign-in"],
        ["/admin/login", "/admin/sign-in"],
        ["/admin/ui-kit", "/admin/ui-kit/buttons"],
        // Bengali posts live under /bn/blog; the list is one page for both languages.
        ["/bn", "/blog"],
        ["/bn/blog", "/blog"],
      ].map(([source = "", destination = ""]) => ({
        source,
        destination,
        permanent: false,
      })),
    ];
  },
  allowedDevOrigins: [new URL(env.SITE_URL).hostname],
};

export default nextConfig;
