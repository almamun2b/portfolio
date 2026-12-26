import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yIssues } from "./helpers";

const ROUTES = [
  "/",
  "/about",
  "/projects",
  "/contact",
  "/privacy-policy",
  "/terms-and-conditions",
  "/projects/travel-buddy",
  "/projects/express-prisma-starter",
];

for (const route of ROUTES) {
  test(`${route} renders cleanly`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);

    await expectNoSeriousA11yIssues(page);
    expect(errors).toEqual([]);
  });
}

test("unknown pages 404 without a canonical", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

const REDIRECTS: [string, string][] = [
  ["/about-me", "/about"],
  ["/contact-me", "/contact"],
  ["/project", "/projects"],
  ["/project/travel-buddy", "/projects/travel-buddy"],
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
  ["/projects/fullstack-starter-kit", "/projects/nextjs-starter-template"],
  ["/projects/lead-enrichment-pipeline", "/projects/linkedin-lead-generation"],
  ["/projects/contact-discovery-cli", "/projects/website-email-scraper"],
  ["/mamun.pdf", "/resume.pdf"],
  ["/terms-conditions", "/terms-and-conditions"],
];

test("old URLs redirect permanently", async ({ request }) => {
  for (const [from, to] of REDIRECTS) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    expect(response.headers().location, from).toBe(to);
  }
});

test("sign-in addresses people type by habit lead to the sign-in page", async ({
  request,
}) => {
  for (const from of ["/login", "/admin/login"]) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(307);
    expect(response.headers().location, from).toBe("/admin/sign-in");
  }
});

test("icons and manifest are served", async ({ request }) => {
  for (const path of [
    "/favicon.ico",
    "/apple-icon.png",
    "/manifest.webmanifest",
    "/tech-sprite.svg",
    "/icons/icon-512.png",
  ])
    expect((await request.get(path)).status(), path).toBe(200);
});

test("search engines, feed readers and agents find their files", async ({
  request,
}) => {
  for (const [path, type, text] of [
    ["/robots.txt", "text/plain", "Disallow: /admin\n"],
    ["/sitemap.xml", "application/xml", "/projects/travel-buddy</loc>"],
    ["/feed.xml", "application/rss+xml", "<language>en</language>"],
    ["/bn/feed.xml", "application/rss+xml", "<language>bn</language>"],
    ["/llms.txt", "text/markdown", "/projects/travel-buddy)"],
    ["/.well-known/security.txt", "text/plain", "Contact: "],
  ] as const) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"], path).toContain(type);
    expect(await response.text(), path).toContain(text);
  }
});

test("the light theme passes the same accessibility check", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("theme", "light");
  });
  for (const route of ["/", "/projects", "/contact"]) {
    await page.goto(route);
    await expect(page.locator("html")).toHaveClass(/\blight\b/);
    await expectNoSeriousA11yIssues(page, route);
  }
});

test("a page is drawn whole, with its first pictures", async ({ request }) => {
  for (const [path, pictures] of [
    ["/", 1],
    ["/about", 1],
    ["/projects", 3],
    ["/blog", 0],
  ] as const) {
    const html = await (await request.get(path)).text();
    const [head = "", body = ""] = html.split("</head>");
    expect(head, path).toMatch(/<link rel="expect" href="#page-end"/);
    expect(body, path).toMatch(/id="page-end"/);
    const sync = body.match(/<img [^>]*decoding="sync"/g) ?? [];
    expect(sync.length, path).toBeGreaterThanOrEqual(pictures);
  }
});
