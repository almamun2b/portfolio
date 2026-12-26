import { test, type Page } from "@playwright/test";
import { EMAIL, PASSWORD, expect, expectAccessible, signIn } from "./helpers";

// Putting categories in order. It works on the whole list, so it runs after the
// other tests (playwright.config.ts; alone with `--no-deps`), and each device
// has a list of its own: project categories with a mouse on the
// desktop, blog categories with a finger on the phone.
test.describe.configure({ mode: "serial", timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
}

const stamp = Date.now().toString(36);
const LISTS = {
  project: {
    noun: "project category",
    path: "/admin/project-categories",
    api: "/api/project-categories",
    site: "/projects",
  },
  blog: {
    noun: "blog category",
    path: "/admin/blog-categories",
    api: "/api/blog-categories",
    site: "/blog",
  },
};

let list = LISTS.project;
let touch = false;
let page: Page;
/** How it was, to put back at the end. */
let before: Category[] = [];
const added: string[] = [];
let saves = 0;

const send = async (
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  data?: unknown,
) => {
  const response = await page.request.fetch(url, { method, data });
  expect(response.ok(), `${method} ${url}`).toBe(true);
  return ((await response.json()) as { data: { id: string } | null }).data;
};
const categories = async () => {
  const response = await page.request.get(
    `${list.api}?limit=100&sortBy=sortOrder&sortOrder=asc`,
  );
  return ((await response.json()) as { data: Category[] }).data;
};

test.beforeAll(async ({ browser }, info) => {
  const { baseURL, viewport, hasTouch, isMobile, userAgent } = info.project.use;
  const context = await browser.newContext({
    baseURL,
    viewport,
    hasTouch,
    isMobile,
    userAgent,
  });
  page = await context.newPage();
  touch = isMobile === true;
  list = touch ? LISTS.blog : LISTS.project;
  await signIn(page);
  page.on("request", (request) => {
    if (request.method() === "POST" && request.headers()["next-action"])
      saves += 1;
  });
  before = await categories();
  if (!touch) return;

  // The seed has no posts, and the /blog filter lists only categories in use.
  const ids: string[] = [];
  for (const name of ["One", "Two", "Three"]) {
    const row = await send("POST", list.api, {
      name: `Order ${name} ${stamp}`,
      slug: `order-${name.toLowerCase()}-${stamp}`,
    });
    if (row) ids.push(row.id);
  }
  const post = await send("POST", "/api/posts", {
    title: `Order post ${stamp}`,
    slug: `order-post-${stamp}`,
    excerpt: "A summary that is long enough.",
    body: "<p>Hello</p>",
    status: "PUBLISHED",
    categoryIds: ids,
  });
  // The post first: a category in use can't be deleted.
  added.push(
    `/api/posts/${post?.id ?? ""}`,
    ...ids.map((id) => `${list.api}/${id}`),
  );
});

test.afterAll(async () => {
  for (const url of added) await page.request.delete(url);
  for (const { id, name, slug, description, sortOrder } of before)
    await send("PATCH", `${list.api}/${id}`, {
      name,
      slug,
      description: description ?? "",
      sortOrder,
    });
  expect(await categories()).toMatchObject(
    before.map(({ id, sortOrder }) => ({ id, sortOrder })),
  );
  await page.context().close();
});

const rows = () => page.locator("tbody tr");
const order = () =>
  rows().evaluateAll((all) =>
    all.map((row) => row.querySelector(".font-mono")?.textContent ?? ""),
  );
const handle = (index: number) =>
  rows()
    .nth(index)
    .getByRole("button", { name: /^Reorder / });
const menu = async (index: number, item: string) => {
  await rows()
    .nth(index)
    .getByRole("button", { name: /^Actions for / })
    .click();
  return page.getByRole("menuitem", { name: item });
};

/** Opens the list and waits until its handles listen. */
async function open(query = "") {
  await page.goto(`${list.path}?limit=100${query}`);
  await expect(handle(0)).toBeVisible();
  await expect
    .poll(() =>
      handle(0).evaluate((node) =>
        Object.keys(node).some((key) => key.startsWith("__reactProps")),
      ),
    )
    .toBe(true);
  saves = 0;
}

/** Drags row `from` just past the middle of row `to`, by mouse or finger. */
async function drag(from: number, to: number) {
  await handle(from).scrollIntoViewIfNeeded();
  const start = await handle(from).boundingBox();
  let target = await rows().nth(to).boundingBox();
  if (!start || !target) throw new Error("The rows are not on screen");
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  const part = to > from ? 0.8 : 0.2;
  const path = (a: number, b: number) =>
    [1, 2, 3, 4, 5].map((n) => a + ((b - a) * n) / 5);
  const end = target.y + target.height * part;
  if (!touch) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const at of path(y, end)) await page.mouse.move(x, at);
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const finger = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at === undefined ? [] : [{ x, y: at }],
    });
  await finger("touchStart", y);
  // A row that is out of sight: rest near the edge until the page brings it in.
  const { height = 0 } = page.viewportSize() ?? {};
  const edge = Math.min(Math.max(end, 100), height - 40);
  for (const at of path(y, edge)) await finger("touchMove", at);
  if (edge !== end) {
    await expect(rows().nth(to)).toBeInViewport({ ratio: 0.9 });
    target = await rows().nth(to).boundingBox();
    if (!target) throw new Error("The row is gone");
    for (const at of path(edge, target.y + target.height * part))
      await finger("touchMove", at);
  }
  await finger("touchEnd");
}

/** The order `slugs` has after the row at `from` went to `to`. */
const moved = (slugs: string[], from: number, to: number) => {
  const next = [...slugs];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** On screen at once, saved with one request, and still there after a reload. */
async function expectSaved(expected: string[]) {
  expect(await order()).toEqual(expected);
  await expect
    .poll(async () => (await categories()).map((c) => c.slug))
    .toEqual(expected);
  expect((await categories()).map((c) => c.sortOrder)).toEqual(
    expected.map((_, index) => index),
  );
  expect(saves).toBe(1);
  await open();
  expect(await order()).toEqual(expected);
}

/** The public filter shows the same order, without the unused categories. */
async function expectPublic(expected: string[]) {
  await page.goto(list.site);
  const shown = await page
    .getByRole("navigation", { name: /^Filter / })
    .getByRole("link")
    .evaluateAll((links) =>
      links.flatMap(
        (link) =>
          new URL((link as HTMLAnchorElement).href).searchParams.get(
            "category",
          ) ?? [],
      ),
    );
  expect(shown.length).toBeGreaterThan(2);
  expect(shown).toEqual(expected.filter((slug) => shown.includes(slug)));
}

test("dragging a row saves the order and the public filter follows", async () => {
  await open();
  await expectAccessible(page);
  const start = await order();
  const last = start.length - 1;
  await drag(last, 0);
  const next = moved(start, last, 0);
  await expectSaved(next);
  await expectPublic(next);
});

test("the keyboard saves once, on drop, and Escape cancels", async () => {
  await open();
  const start = await order();
  await handle(0).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect.poll(order).toEqual(moved(start, 0, 2));
  await page.keyboard.press("Escape");
  await expect.poll(order).toEqual(start);
  await expect(handle(0)).toBeFocused();

  // Leaving a row that is still picked up puts it back too.
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Tab");
  await expect.poll(order).toEqual(start);

  await handle(0).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(saves).toBe(0);
  await page.keyboard.press("Space");
  await expect(handle(2)).toBeFocused();
  await expectSaved(moved(start, 0, 2));
});

test("the row's menu moves it up and down", async () => {
  await open();
  const start = await order();
  await expect(await menu(0, "Move up")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.keyboard.press("Escape");
  await (await menu(0, "Move down")).click();
  await expect.poll(order).toEqual(moved(start, 0, 1));
  await expectSaved(moved(start, 0, 1));
  await (await menu(1, "Move up")).click();
  await expect.poll(order).toEqual(start);
  await expectSaved(start);
});

test("the order is fixed during a search and in another sorting", async () => {
  const [first = ""] = (await categories()).map((c) => c.slug);
  for (const [query, reason] of [
    [`&searchTerm=${first}`, /Clear the search/],
    ["&sortBy=name", /Sort by Order/],
    ["&sortBy=sortOrder&sortOrder=desc", /Sort by Order/],
  ] as const) {
    await open(query);
    const start = await order();
    await expect(handle(0)).toHaveAttribute("aria-disabled", "true");
    await expect(handle(0)).toHaveAttribute("title", reason);
    if (start.length > 1) await drag(0, 1);
    await handle(0).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    expect(await order()).toEqual(start);
    await expect(await menu(0, "Move down")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await page.keyboard.press("Escape");
    expect(saves).toBe(0);
  }
});

test("a new category goes last, and a deleted one can't be moved", async () => {
  await open();
  const start = await order();
  await page.getByRole("button", { name: `Add ${list.noun}` }).click();
  const drawer = page.getByRole("dialog", { name: `Add ${list.noun}` });
  await expect(drawer.getByLabel("Order")).toHaveValue("");
  const slug = `order-new-${stamp}`;
  await drawer.getByLabel("Name").fill(`Order new ${stamp}`);
  await drawer.getByLabel("Slug").fill(slug);
  await drawer.getByRole("button", { name: `Add ${list.noun}` }).click();
  await expect.poll(order).toEqual([...start, slug]);

  // Deleted somewhere else while this page is open: the row goes back.
  const fresh = (await categories()).find((c) => c.slug === slug);
  added.push(`${list.api}/${fresh?.id ?? ""}`);
  await open();
  await send("DELETE", `${list.api}/${fresh?.id ?? ""}`);
  await drag(start.length, start.length - 1);
  await expect(page.getByText(/no longer exists\. Refresh/)).toBeVisible();
  await expect.poll(order).toEqual([...start, slug]);
  await open();
  expect(await order()).toEqual(start);
});
