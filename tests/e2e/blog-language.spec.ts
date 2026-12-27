import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from "@playwright/test";
import {
  EMAIL,
  PASSWORD,
  adminSession,
  expectNoSeriousA11yIssues,
} from "./helpers";

// One post in English and Bengali, made through the API and removed afterwards.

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
    storageState: await adminSession(),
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

test("a post in one language is listed for every visitor", async ({
  browser,
}) => {
  const page = await visit(browser, "America/New_York");
  await page.goto("/blog");
  await expect(page.getByRole("link", { name: title.BN })).toBeVisible();
  await page.context().close();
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
  await expect(page.getByRole("article", { name: title.BN })).toHaveAttribute(
    "lang",
    "bn",
  );
  for (const path of [`/bn/blog/${slug}`, "/blog"]) {
    await page.goto(path);
    await expectNoSeriousA11yIssues(page);
  }
});

const formOf = (page: Page, name: "Bengali" | "English") =>
  page.getByRole("form", { name: `${name} post` });

async function write(
  page: Page,
  name: "Bengali" | "English",
  title: string,
): Promise<void> {
  const form = formOf(page, name);
  await form.getByLabel(/^Title/).fill(title);
  await form.getByLabel(/^Summary/).fill("A summary that is long enough.");
  await form.getByRole("textbox", { name: "Post", exact: true }).fill(title);
  await form.getByLabel(/^Status/).selectOption("PUBLISHED");
}

test("a post is written in both languages on one page", async ({
  browser,
}, info) => {
  const context = await browser.newContext({
    storageState: await adminSession(),
  });
  const page = await context.newPage();
  const stamp = `${info.project.name}-${Date.now().toString(36)}`;
  const slug = `e2e-editor-${stamp}`;
  const bengali = `E2E বাংলা ${stamp}`;
  const english = `E2E English ${stamp}`;
  const tab = (name: string) => page.getByRole("tab", { name });

  // Bengali comes first. Switching keeps what was typed, and carries the slug.
  await page.goto("/admin/blogs/new");
  await expect(tab("বাংলা")).toHaveAttribute("aria-selected", "true");
  await write(page, "Bengali", bengali);
  await formOf(page, "Bengali").getByLabel(/^Slug/).fill(slug);
  await tab("English").click();
  await expect(formOf(page, "English").getByLabel(/^Slug/)).toHaveValue(slug);
  await write(page, "English", english);
  await tab("বাংলা").click();
  await expect(formOf(page, "Bengali").getByLabel(/^Title/)).toHaveValue(
    bengali,
  );

  // A save changes nothing on the page: the same editor, in the same place.
  // Only the address does, so that a reload finds the post.
  const editor = formOf(page, "Bengali").getByRole("textbox", { name: "Post" });
  await editor.evaluate((node) => (node.dataset.same = "yes"));
  await page.evaluate(() => {
    scrollTo(0, 300);
  });
  const create = page.getByRole("button", { name: "Create Bengali post" });
  await expect(create).toBeEnabled();
  const place = await create.boundingBox();
  if (!place) throw new Error("No button.");
  await page.mouse.click(place.x + 40, place.y + 15);
  await expect(page.getByText("Bengali post created.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/blogs\/new\?post=/);
  await expect(
    page.getByRole("heading", { level: 1, name: bengali }),
  ).toBeVisible();
  await expect(editor).toHaveAttribute("data-same", "yes");
  expect(await page.evaluate(() => scrollY)).toBe(300);
  await tab("English").click();
  await expect(formOf(page, "English").getByLabel(/^Title/)).toHaveValue(
    english,
  );
  await page.getByRole("button", { name: "Create English post" }).click();
  await expect(page.getByText("English post created.")).toBeVisible();
  await expect(tab("English")).toHaveAttribute("aria-selected", "true");
  await expectNoSeriousA11yIssues(page);
  await page.reload();
  await expect(formOf(page, "Bengali").getByLabel(/^Title/)).toHaveValue(
    bengali,
  );
  await tab("English").click();
  await expect(formOf(page, "English").getByLabel(/^Title/)).toHaveValue(
    english,
  );

  // The next new post starts empty.
  await page.goto("/admin/blogs");
  await page.getByRole("link", { name: "New post" }).first().click();
  await expect(page).toHaveURL(/\/admin\/blogs\/new$/);
  await expect(formOf(page, "Bengali").getByLabel(/^Title/)).toHaveValue("");
  await expect(formOf(page, "Bengali").getByLabel(/^Slug/)).toHaveValue("");

  // One row for the post, and a new slug moves both languages.
  await page.goto(`/admin/blogs?searchTerm=${slug}`);
  const actions = page.getByRole("button", { name: /^Actions for E2E/ });
  await expect(actions).toHaveCount(1);
  await page.getByRole("link", { name: bengali }).first().click();
  await expect(page).toHaveURL(/\/admin\/blogs\/(?!new)/);
  await formOf(page, "Bengali").getByLabel(/^Slug/).fill(`${slug}-moved`);
  await page.getByRole("button", { name: "Save Bengali post" }).click();
  await expect(page.getByText("Bengali post saved.")).toBeVisible();
  for (const [path, title] of [
    [`/bn/blog/${slug}-moved`, bengali],
    [`/blog/${slug}-moved`, english],
  ] as const) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain(title);
  }
  // Links to the address it had still arrive.
  const old = await page.request.get(`/blog/${slug}`, { maxRedirects: 0 });
  expect(old.status()).toBe(308);
  expect(old.headers().location).toBe(`/blog/${slug}-moved`);

  // Deleting the post removes both.
  await page.goto(`/admin/blogs?searchTerm=${slug}`);
  await actions.click();
  await page.getByRole("menuitem", { name: "Delete post" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(`${slug}-moved`);
  await dialog.getByRole("button", { name: "Delete post" }).click();
  await expect(dialog).toBeHidden();
  for (const path of [`/bn/blog/${slug}-moved`, `/blog/${slug}-moved`])
    expect((await page.request.get(path)).status()).toBe(404);
  await context.close();
});
