import {
  test,
  type APIRequestContext,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { EMAIL, PASSWORD, expect, expectAccessible, signIn } from "./helpers";

// What must not get lost while editing: unsaved text, the result of a save
// whose window was closed, and the old address of a page.
test.describe.configure({ timeout: 60_000 });
test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.");

const stampOf = (info: TestInfo) =>
  `${info.project.name}-${Date.now().toString(36)}`;

async function createPost(
  request: APIRequestContext,
  slug: string,
  data: Record<string, unknown> = {},
): Promise<string> {
  const response = await request.post("/api/posts", {
    data: {
      title: `E2E ${slug}`,
      slug,
      excerpt: "Written by a test, then removed.",
      body: "<h2>Part</h2><p>Text</p>",
      ...data,
    },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return ((await response.json()) as { data: { id: string } }).data.id;
}

/** Fields listen once React has taken the page over. */
const ready = (page: Page) =>
  expect
    .poll(() =>
      page
        .getByLabel(/^Title/)
        .first()
        .evaluate((node) =>
          Object.keys(node).some((key) => key.startsWith("__reactProps")),
        ),
    )
    .toBe(true);

test("unsaved changes are shown, and leaving asks first", async ({
  page,
}, info) => {
  await signIn(page);
  const slug = `e2e-unsaved-${stampOf(info)}`;
  const id = await createPost(page.request, slug);
  try {
    await page.goto(`/admin/blogs/${id}`);
    await ready(page);
    const bar = page.locator("[data-save-bar]");
    // Opening a page changes nothing, also once the editor has loaded.
    await expect(page.getByRole("textbox", { name: "Post" })).toBeVisible();
    await expect(bar.getByRole("status")).toHaveText("No unsaved changes");
    await expect(bar).toBeInViewport();

    await page.getByLabel(/^Title/).fill("A better title");
    await expect(bar.getByRole("status")).toHaveText("Unsaved changes");
    await expectAccessible(page);

    const back = page.getByRole("link", { name: "Back to posts" }).first();
    await back.click();
    const ask = page.getByRole("dialog", { name: "Leave without saving?" });
    await expect(ask).toBeVisible();
    await ask.getByRole("button", { name: "Stay here" }).click();
    await expect(ask).toBeHidden();
    await expect(page.getByLabel(/^Title/)).toHaveValue("A better title");

    // Closing the tab asks too, with the browser's own words.
    const asked = page.waitForEvent("dialog");
    await page.evaluate(() => {
      setTimeout(() => {
        location.reload();
      });
    });
    const native = await asked;
    expect(native.type()).toBe("beforeunload");
    await native.dismiss();

    await bar.getByRole("button", { name: /^Save/ }).click();
    await expect(page.getByText("English post saved.")).toBeVisible();
    await expect(bar.getByRole("status")).toHaveText("No unsaved changes");
    await expect(page).toHaveURL(new RegExp(`/admin/blogs/${id}$`));
    await back.click();
    await expect(page).toHaveURL(/\/admin\/blogs$/);
  } finally {
    await page.request.delete(`/api/posts/${id}`);
  }
});

test("a save still counts when its window is closed meanwhile", async ({
  page,
}, info) => {
  await signIn(page);
  const slug = `e2e-closed-${stampOf(info)}`;
  await page.goto("/admin/blog-categories");
  await page.getByRole("button", { name: "Add blog category" }).first().click();
  const drawer = page.getByRole("dialog", { name: "Add blog category" });
  await drawer.getByLabel("Name").fill(slug);
  await drawer.getByLabel("Slug").fill(slug);
  let release = () => {
    /* set below */
  };
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/admin/blog-categories*", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  await drawer.getByRole("button", { name: "Add blog category" }).click();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  release();
  await expect(page.getByText(/category (added|created)/i)).toBeVisible();
  await expect(page.getByRole("cell", { name: slug }).first()).toBeVisible();

  const { data } = (await (
    await page.request.get(`/api/blog-categories?searchTerm=${slug}`)
  ).json()) as { data: { id: string }[] };
  for (const { id } of data)
    await page.request.delete(`/api/blog-categories/${id}`);
});

test("the old address of a post leads to the new one", async ({
  page,
}, info) => {
  await signIn(page);
  const { request } = page;
  const [first, second, third] = ["a", "b", "c"].map(
    (part) => `e2e-moved-${part}-${stampOf(info)}`,
  ) as [string, string, string];
  const data = { status: "PUBLISHED", language: "EN" };
  const id = await createPost(request, first, data);
  const rename = async (slug: string) => {
    const response = await request.patch(`/api/posts/${id}`, {
      data: {
        ...data,
        title: "E2E moved",
        slug,
        excerpt: "Written by a test, then removed.",
        body: "<p>Text</p>",
      },
    });
    expect(response.ok(), await response.text()).toBe(true);
  };
  const visit = async (slug: string) => {
    const response = await request.get(`/blog/${slug}`, { maxRedirects: 0 });
    return [response.status(), response.headers().location ?? null];
  };
  try {
    expect(await visit(first)).toEqual([200, null]);
    await rename(second);
    expect(await visit(first)).toEqual([308, `/blog/${second}`]);
    // One step from every old address, not a chain.
    await rename(third);
    expect(await visit(first)).toEqual([308, `/blog/${third}`]);
    expect(await visit(second)).toEqual([308, `/blog/${third}`]);
    // An address that is used again is the page itself.
    await rename(first);
    expect(await visit(first)).toEqual([200, null]);
    expect(await visit(third)).toEqual([308, `/blog/${first}`]);
  } finally {
    await request.delete(`/api/posts/${id}`);
  }
  expect((await visit(third))[0]).toBe(404);
});
