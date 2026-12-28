import { test, type APIRequestContext, type Page } from "@playwright/test";
import { EMAIL, PASSWORD, adminSession, expect } from "./helpers";

// What an editor may and may not do: by page, and by the API, which runs the
// same services as the Server Actions.

// In order: the last test changes a setting that counts for every editor.
test.describe.configure({ mode: "serial", timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");

const stamp = Date.now().toString(36);
const editorPassword = "E2e-editor-pass-1";
let admin: APIRequestContext;
let editor: APIRequestContext;
let editorId = "";
const posts: string[] = [];
/** Whether this run changed the setting. */
let limited = false;

interface Answer {
  data?: { id?: string; role?: string; slug?: string }[] & { id?: string };
}
const idOf = async (response: { json: () => Promise<unknown> }) =>
  ((await response.json()) as Answer).data?.id ?? "";

/** The frame of the admin is on its way by then, so the status is 200. */
async function expectMissing(page: Page, path: string) {
  await page.goto(`/admin${path}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "This page doesn't exist" }),
    path,
  ).toBeVisible();
}

const newPost = (slug: string, language = "EN") => ({
  title: `Roles ${slug}`,
  slug,
  language,
  excerpt: "A summary that is long enough.",
  body: "<p>Hello</p>",
  status: "DRAFT",
});

test.beforeAll(async ({ playwright }, info) => {
  const requests = playwright.request;
  const { baseURL } = info.project.use;
  const email = `e2e-editor-${info.project.name}-${stamp}@example.com`;
  admin = await requests.newContext({
    baseURL,
    storageState: await adminSession(),
  });
  const created = await admin.post("/api/users", {
    data: {
      name: "E2E Editor",
      email,
      password: editorPassword,
      role: "EDITOR",
    },
  });
  expect(created.status()).toBe(201);
  editorId = await idOf(created);

  editor = await requests.newContext({ baseURL });
  const csrf = (await (await editor.get("/api/auth/csrf")).json()) as {
    csrfToken: string;
  };
  await editor.post("/api/auth/callback/credentials", {
    form: { csrfToken: csrf.csrfToken, email, password: editorPassword },
  });
});

test.afterAll(async () => {
  if (limited)
    await admin.put("/api/settings/editors", { data: { editorPosts: "all" } });
  for (const id of posts) await admin.delete(`/api/posts/${id}`);
  await admin.delete(`/api/users/${editorId}`);
  await admin.dispose();
  await editor.dispose();
});

test("an editor opens everything but users, the audit log and storage", async ({
  page,
}) => {
  await page.context().addCookies((await editor.storageState()).cookies);
  for (const path of [
    "",
    "/projects",
    "/blogs",
    "/media",
    "/messages",
    "/account",
  ])
    expect((await page.goto(`/admin${path}`))?.status(), path).toBe(200);
  await expect(
    page.locator("main").getByText("Editor", { exact: true }),
  ).toBeVisible();

  await page.goto("/admin/settings");
  await expect(page.getByRole("tab", { name: "Profile" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "File storage" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "AI models" })).toHaveCount(0);
  // They may turn it on, but not see what visitors asked or what it costs.
  await page.getByRole("tab", { name: "Assistant" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Show Ask my assistant" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Update knowledge" }),
  ).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Editors" })).toHaveCount(0);

  for (const path of [
    "/users",
    `/users/${editorId}`,
    "/audit-log",
    "/assistant",
  ])
    await expectMissing(page, path);
  await page.goto("/admin");
  // The menu and the dashboard leave out what would be a 404.
  await expect(page.locator('main a[href="/admin/projects"]')).toBeVisible();
  await expect(page.locator('main a[href="/admin/users"]')).toBeHidden();
});

test("an editor can't manage anyone, whatever they send", async () => {
  const { data } = (await (await admin.get("/api/users?limit=100")).json()) as {
    data: { id: string; email: string }[];
  };
  const other = data.find(({ email }) => email === EMAIL)?.id ?? "";
  const tries = [
    editor.get("/api/users"),
    editor.get(`/api/users/${other}`),
    editor.post("/api/users", { data: {} }),
    editor.patch(`/api/users/${editorId}`, {
      data: { name: "Me", email: "me@example.com", role: "ADMIN" },
    }),
    editor.put(`/api/users/${other}/password`, {
      data: { password: "Another-pass-1" },
    }),
    editor.delete(`/api/users/${other}`),
    editor.get("/api/audit-logs"),
    editor.get(`/api/users/${other}/sessions`),
    editor.delete(`/api/users/${other}/sessions`),
    editor.put("/api/settings/editors", { data: { editorPosts: "all" } }),
    editor.put("/api/settings/storage", { data: { mediaDriver: "disk" } }),
  ];
  for (const response of await Promise.all(tries)) {
    expect(response.ok(), response.url()).toBe(false);
    expect([403, 404, 405], response.url()).toContain(response.status());
  }
  // Their own sessions are part of their account.
  const own = await editor.get(`/api/users/${editorId}/sessions`);
  expect(own.status()).toBe(200);
});

test("the last admin stays an admin", async () => {
  const { data } = (await (await admin.get("/api/users?limit=100")).json()) as {
    data: { id: string; email: string; name: string }[];
  };
  const me = data.find(({ email }) => email === EMAIL);
  const response = await admin.patch(`/api/users/${me?.id ?? ""}`, {
    data: { name: me?.name, email: me?.email, role: "EDITOR" },
  });
  expect(response.status()).toBe(409);
});

test("an editor changes every post, or only their own", async ({
  page,
}, info) => {
  test.skip(
    info.project.name === "mobile",
    "the setting counts for the whole site, and the other run needs it",
  );
  const slug = `roles-${info.project.name}-${stamp}`;
  const theirs = await idOf(
    await admin.post("/api/posts", { data: newPost(`${slug}-admin`) }),
  );
  const own = await idOf(
    await editor.post("/api/posts", { data: newPost(`${slug}-own`) }),
  );
  posts.push(theirs, own);
  const publish = (id: string, name: string) =>
    editor.patch(`/api/posts/${id}`, {
      data: { ...newPost(`${slug}-${name}`), status: "PUBLISHED" },
    });
  expect((await publish(theirs, "admin")).status()).toBe(200);

  limited = true;
  const saved = await admin.put("/api/settings/editors", {
    data: { editorPosts: "own" },
  });
  expect(saved.status()).toBe(200);
  expect((await publish(own, "own")).status()).toBe(200);
  expect((await publish(theirs, "admin")).status()).toBe(404);
  expect((await editor.get(`/api/posts/${theirs}`)).status()).toBe(404);
  expect((await editor.delete(`/api/posts/${theirs}`)).status()).toBe(404);
  await page.context().addCookies((await editor.storageState()).cookies);
  await expectMissing(page, `/blogs/${theirs}`);
  await page.goto(`/admin/blogs/${own}`);
  await expect(page.getByLabel(/^Title/).first()).toHaveValue(
    `Roles ${slug}-own`,
  );
  // Not even by adding a language to it.
  const translation = await editor.post("/api/posts", {
    data: newPost(`${slug}-admin`, "BN"),
  });
  expect(translation.status()).toBe(409);
  const list = (await (
    await editor.get(`/api/posts?limit=100&searchTerm=${slug}`)
  ).json()) as Answer;
  expect(list.data?.map((post) => post.slug)).toEqual([`${slug}-own`]);
});
