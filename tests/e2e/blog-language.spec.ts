import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
} from "@playwright/test";
import { env } from "../../src/env-node";

// One post in English and Bengali, made through the API and removed afterwards.
const EMAIL = env.E2E_ADMIN_EMAIL;
const PASSWORD = env.E2E_ADMIN_PASSWORD;

test.describe.configure({ mode: "serial", timeout: 60_000 });
test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.");

let admin: APIRequestContext;
let slug = "";
const ids: string[] = [];
const title = { EN: "", BN: "" };

const create = (language: "EN" | "BN", ownSlug = slug) =>
  admin.post("/api/posts", {
    data: {
      title: title[language],
      slug: ownSlug,
      language,
      excerpt: "A summary that is long enough.",
      body: "<h2>Part</h2><p>Text</p>",
      status: "PUBLISHED",
    },
  });

async function visit(browser: Browser, timezoneId: string) {
  const context = await browser.newContext({ timezoneId });
  return context.newPage();
}

test.beforeAll(async ({ playwright }, testInfo) => {
  const stamp = `${testInfo.project.name}-${Date.now().toString(36)}`;
  slug = `e2e-language-${stamp}`;
  title.EN = `E2E English ${stamp}`;
  title.BN = `E2E বাংলা ${stamp}`;
  admin = await playwright.request.newContext({
    baseURL: testInfo.project.use.baseURL,
  });
  const { csrfToken } = (await (await admin.get("/api/auth/csrf")).json()) as {
    csrfToken: string;
  };
  await admin.post("/api/auth/callback/credentials", {
    form: { csrfToken, email: EMAIL ?? "", password: PASSWORD ?? "" },
    maxRedirects: 0,
  });
});

test.afterAll(async () => {
  for (const id of ids) await admin.delete(`/api/posts/${id}`);
  await admin.dispose();
});

test("a post in one language is found from either address", async ({
  request,
}) => {
  const response = await create("BN");
  expect(response.status()).toBe(201);
  const { data } = (await response.json()) as { data: { id: string } };
  ids.push(data.id);

  expect((await request.get(`/bn/blog/${slug}`)).status()).toBe(200);
  const other = await request.get(`/blog/${slug}`, { maxRedirects: 0 });
  expect(other.status()).toBe(307);
  expect(other.headers().location).toBe(`/bn/blog/${slug}`);
  expect((await request.get(`/bn/blog/${slug}-no`)).status()).toBe(404);
});

test("its translation takes the same slug, once", async ({ request }) => {
  const response = await create("EN");
  expect(response.status()).toBe(201);
  const { data } = (await response.json()) as { data: { id: string } };
  ids.push(data.id);
  expect((await create("EN")).status()).toBe(409);

  const english = await request.get(`/blog/${slug}`, { maxRedirects: 0 });
  expect(english.status()).toBe(200);
  for (const html of [
    await english.text(),
    await (await request.get(`/bn/blog/${slug}`)).text(),
  ]) {
    for (const [tag, path] of [
      ["en", `/blog/${slug}`],
      ["bn", `/bn/blog/${slug}`],
      ["x-default", `/blog/${slug}`],
    ]) {
      expect(html).toMatch(
        new RegExp(
          `<link rel="alternate" hrefLang="${tag ?? ""}" href="[^"]*${path ?? ""}"`,
          "i",
        ),
      );
    }
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`/bn/blog/${slug}</loc>`);
});

test("the list shows the visitor's language and keeps their choice", async ({
  browser,
}) => {
  for (const [zone, shown, hidden] of [
    ["Asia/Dhaka", title.BN, title.EN],
    ["America/New_York", title.EN, title.BN],
  ] as const) {
    const page = await visit(browser, zone);
    await page.goto("/blog");
    await expect(page.getByRole("link", { name: shown })).toBeVisible();
    await expect(page.getByRole("link", { name: hidden })).toBeHidden();
    await page.context().close();
  }

  const page = await visit(browser, "America/New_York");
  await page.goto("/blog");
  const bengali = page.getByRole("button", { name: "বাংলা" });
  await expect(bengali).toHaveAttribute("aria-pressed", "false");
  await bengali.click();
  await expect(bengali).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: title.BN })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: title.BN })).toBeVisible();
  await expect(page.getByRole("link", { name: title.EN })).toBeHidden();
  await page.context().close();
});

test("a post leads to its translation, and both are accessible", async ({
  page,
}) => {
  await page.goto(`/blog/${slug}`);
  await page.getByRole("link", { name: "বাংলায় পড়ুন" }).click();
  await expect(page).toHaveURL(new RegExp(`/bn/blog/${slug}$`));
  await expect(
    page.getByRole("heading", { level: 1, name: title.BN }),
  ).toBeVisible();
  await expect(
    page.locator("article").filter({ visible: true }),
  ).toHaveAttribute("lang", "bn");
  for (const path of [`/bn/blog/${slug}`, "/blog"]) {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
    ).toEqual([]);
  }
});
