import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { env } from "../../src/env-node";

// CMS flows: contact messages, project/blog categories, projects, blog posts,
// settings. They need a seeded admin and a database, like admin.spec.ts.
const EMAIL = env.E2E_ADMIN_EMAIL;
const PASSWORD = env.E2E_ADMIN_PASSWORD;

test.describe.configure({ mode: "serial", timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.");

const stamp = Date.now().toString(36);
const projectCategory = {
  name: `E2E ProjCat ${stamp}`,
  slug: `e2e-projcat-${stamp}`,
};
const blogCategory = {
  name: `E2E BlogCat ${stamp}`,
  slug: `e2e-blogcat-${stamp}`,
};
const project = { title: `E2E Project ${stamp}`, slug: `e2e-project-${stamp}` };
const post = { title: `E2E Post ${stamp}`, slug: `e2e-post-${stamp}` };

const field = (page: Page, label: RegExp | string) =>
  page.getByLabel(label).filter({ visible: true });

async function expectNoSeriousA11yIssues(page: Page) {
  // The title streams in with the page, a moment after the address changes.
  await expect(page).toHaveTitle(/\S/);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    axe.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
  ).toEqual([]);
}

async function signIn(page: Page) {
  await page.goto("/admin/sign-in");
  await field(page, /^Email/).fill(EMAIL ?? "");
  await field(page, /^Password/).fill(PASSWORD ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/** One closes and the next moves under the pointer, where it would wait; so all of them go. */
async function dismissToasts(page: Page) {
  const close = page
    .getByRole("region", { name: "Notifications" })
    .getByRole("button", { name: "Dismiss notification" });
  await expect(async () => {
    if (await close.count()) await close.first().click({ timeout: 1000 });
    await expect(close).toHaveCount(0, { timeout: 500 });
  }).toPass();
  await page.mouse.move(0, 0);
}

async function deleteRow(
  page: Page,
  name: string,
  confirmLabel: string,
  phrase: string,
) {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", {
    name: new RegExp(`Delete .*${name}`),
  });
  await dialog.getByRole("textbox").fill(phrase);
  await dialog.getByRole("button", { name: confirmLabel }).click();
  await expect(dialog).toBeHidden();
}

test("the public pages arrive fully rendered, with no loader", async ({
  request,
}) => {
  for (const path of ["/", "/projects"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain("Multi-store fulfilment");
    expect(html, path).not.toMatch(/aria-busy="true"|data-skeleton/);
  }
});

test("the contact form stores a message the admin can read", async ({
  browser,
}) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/contact");
  await visitor.getByLabel("Your name").fill(`Visitor ${stamp}`);
  await visitor.getByLabel("Your email").fill("visitor@example.com");
  await visitor
    .getByRole("textbox", { name: /^Message/ })
    .fill("Hello, I would like to talk about a project.");
  await visitor.getByRole("button", { name: "Send message" }).click();
  await expect(
    visitor.getByRole("heading", { name: "Message sent" }),
  ).toBeFocused({ timeout: 20_000 });
  await visitor.close();

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin);
  await admin.goto(`/admin/messages?searchTerm=Visitor ${stamp}`);
  await expect(
    admin.getByRole("link", { name: `Visitor ${stamp}`, exact: true }),
  ).toBeVisible();
  await expectNoSeriousA11yIssues(admin);
  await admin
    .getByRole("link", { name: `Visitor ${stamp}`, exact: true })
    .click();
  await expect(admin.getByRole("heading", { level: 1 })).toContainText(
    `Visitor ${stamp}`,
  );

  // Back in the list: archive it, then delete it, with the row's checkbox.
  const tick = `Select message from Visitor ${stamp}`;
  await admin.goto(`/admin/messages?searchTerm=Visitor ${stamp}`);
  await admin.getByRole("checkbox", { name: tick }).check();
  await expectNoSeriousA11yIssues(admin);
  await admin.getByRole("button", { name: "Archive" }).click();
  await expect(admin.getByText("1 message archived.")).toBeVisible();
  await admin.goto(
    `/admin/messages?status=ARCHIVED&searchTerm=Visitor ${stamp}`,
  );
  await admin
    .getByRole("checkbox", { name: "Select all rows on this page" })
    .check();
  await admin.getByRole("button", { name: "Delete", exact: true }).click();
  await admin
    .getByRole("dialog", { name: "Delete 1 message?" })
    .getByRole("button", { name: "Delete 1 message" })
    .click();
  await expect(admin.getByText("No messages match")).toBeVisible();
  await admin.close();
});

/** Searches a multi-select and picks one option with the keyboard-free path. */
async function choose(page: Page, label: string, option: string) {
  const box = page.getByRole("combobox", { name: label });
  // The editor takes the focus back a moment after one of its windows closes,
  // which shuts a list that a script has already opened.
  await expect(async () => {
    await box.fill(option);
    await page
      .getByRole("option", { name: option, exact: true })
      .click({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });
  await expect(
    page.getByRole("button", { name: `Remove ${option}`, exact: true }),
  ).toBeVisible();
  await box.press("Escape");
}

test("separate project and blog categories, a project, and a post go from draft to the public site", async ({
  page,
}) => {
  await signIn(page);

  // Project category
  await page.goto("/admin/project-categories");
  await page.getByRole("button", { name: "Add project category" }).click();
  const projectDrawer = page.getByRole("dialog", {
    name: "Add project category",
  });
  await projectDrawer.getByLabel("Name").fill(projectCategory.name);
  await projectDrawer.getByLabel("Slug").fill(projectCategory.slug);
  await projectDrawer
    .getByRole("button", { name: "Add project category" })
    .click();
  await expect(page.getByText(projectCategory.name).first()).toBeVisible();

  // Blog category
  await page.goto("/admin/blog-categories");
  // On a fresh database the empty state repeats the button; take the header one.
  await page.getByRole("button", { name: "Add blog category" }).first().click();
  const blogDrawer = page.getByRole("dialog", {
    name: "Add blog category",
  });
  await blogDrawer.getByLabel("Name").fill(blogCategory.name);
  await blogDrawer.getByLabel("Slug").fill(blogCategory.slug);
  await blogDrawer.getByRole("button", { name: "Add blog category" }).click();
  await expect(page.getByText(blogCategory.name).first()).toBeVisible();

  // Project: a draft is not public yet.
  await page.goto("/admin/projects/new");
  await field(page, "Title").fill(project.title);
  await field(page, "Slug").fill(project.slug);
  await field(page, "Tagline").fill("A tagline that is long enough to pass.");
  await field(page, "Summary").fill(
    "A summary that is long enough to pass validation.",
  );
  await field(page, "Role line").fill("Sole developer on the whole thing");
  await choose(page, "Project categories", projectCategory.name);
  await choose(page, "Technologies", "React");
  await field(page, "The problem").fill("The problem statement for the test.");
  await field(page, "Approach").fill("First point\nSecond point");
  await field(page, "Outcomes").fill("One outcome");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/\/admin\/projects\/[a-z0-9]+$/);
  // Wait for the edit page itself: the URL changes before its content arrives.
  await expect(
    page.getByRole("heading", { level: 1, name: project.title }),
  ).toBeVisible();
  // Not found for visitors.
  const hidden = await page.request.get(`/projects/${project.slug}`);
  expect(hidden.status()).toBe(404);
  const draft = await hidden.text();
  expect(draft).toContain('name="robots" content="noindex"');
  expect(draft).not.toContain(project.title);

  // Publish it: it appears in the static project list and its own page.
  await field(page, "Status").selectOption("PUBLISHED");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText("Project saved.")).toBeVisible();
  await dismissToasts(page);
  // Coming back to the form must not announce the old save again.
  await page.getByRole("link", { name: "Back to projects" }).first().click();
  await expect(page).toHaveURL(/\/admin\/projects$/);
  await page.goBack();
  await expect(field(page, "Title")).toBeVisible();
  await expect(page.getByText("Project saved.")).toHaveCount(0);
  const list = await (await page.request.get("/projects")).text();
  expect(list).toContain(project.title);
  expect(list).toContain(projectCategory.name);
  const filtered = await (
    await page.request.get(`/projects?category=${projectCategory.slug}`)
  ).text();
  expect(filtered).toContain(project.title);
  await page.goto(`/projects?category=${projectCategory.slug}`);
  await expect(page.locator("#project-list > li:not([hidden])")).toHaveCount(1);
  await expect(page.locator("#project-list > li:not([hidden])")).toContainText(
    project.title,
  );
  const detail = await (
    await page.request.get(`/projects/${project.slug}`)
  ).text();
  expect(detail).toContain(project.title);
  expect(detail).toContain("illustration");

  // Post with the rich-text editor
  await page.goto("/admin/blogs/new");
  await page.getByRole("tab", { name: "English" }).click();
  await field(page, /^Title/).fill(post.title);
  await field(page, "Slug").fill(post.slug);
  await field(page, "Summary").fill("A post summary that is long enough.");
  const editor = page.getByRole("textbox", { name: "Post" });
  await editor.click();
  await page.keyboard.type("Hello from the editor");
  await page.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.type(" and bold text");
  // What the newer tools write has to come through the server unchanged.
  const styled = [
    '<ol style="list-style-type: lower-roman;"><li><p>Roman</p></li></ol>',
    '<p data-indent="2" style="line-height: 1.75; text-align: justify;">In</p>',
    '<p><span style="color: var(--ink-blue);">Blue</span> <mark style="background-color: var(--mark-green);">green</mark></p>',
  ];
  await page.getByRole("button", { name: "Insert and more tools" }).click();
  await page.getByRole("menuitem", { name: "Source code" }).click();
  const source = page.getByRole("textbox", { name: "HTML" });
  await source.fill(`${await source.inputValue()}${styled.join("")}`);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(source).toBeHidden();
  await expect(editor).toBeFocused();
  await choose(page, "Blog categories", blogCategory.name);
  await field(page, "Status").selectOption("PUBLISHED");
  await page.getByRole("button", { name: "Create English post" }).click();
  await expect(page).toHaveURL(/\/admin\/blogs\/[a-z0-9]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: post.title }),
  ).toBeVisible();
  const article = await (await page.request.get(`/blog/${post.slug}`)).text();
  expect(article).toContain("Hello from the editor");
  expect(article).toContain("<strong>");
  expect(article).toMatch(/<ol style="list-style-type: ?lower-roman/);
  expect(article).toMatch(/<p[^>]*data-indent="2"/);
  expect(article).toMatch(/line-height: ?1\.75/);
  expect(article).toMatch(/color: ?var\(--ink-blue\)/);
  expect(article).toMatch(/background-color: ?var\(--mark-green\)/);
  // In the page itself, not in a hidden part that a script shows later.
  expect(article).not.toContain('<div hidden id="S:');
  const nav = await (await page.request.get("/")).text();
  expect(nav).toContain('href="/blog"');
  const blog = await (await page.request.get("/blog")).text();
  expect(blog).toContain(blogCategory.name);
  expect(blog).toContain(`/blog?category=${blogCategory.slug}`);
  await page.goto(`/blog?category=${blogCategory.slug}`);
  const listed = page.locator("#blog-list > li").filter({ visible: true });
  await expect(listed).toHaveCount(1);
  await expect(listed).toContainText(post.title);
  await expectNoSeriousA11yIssues(page);

  // Clean up so the run leaves the data as it found it.
  await page.goto(`/admin/blogs?searchTerm=${post.slug}`);
  await deleteRow(page, post.title, "Delete post", post.slug);
  await page.goto(`/admin/projects?searchTerm=${project.slug}`);
  await deleteRow(page, project.title, "Delete project", project.slug);
  await page.goto(
    `/admin/project-categories?searchTerm=${projectCategory.slug}`,
  );
  await deleteRow(
    page,
    projectCategory.name,
    "Delete project category",
    projectCategory.slug,
  );
  await page.goto(`/admin/blog-categories?searchTerm=${blogCategory.slug}`);
  await deleteRow(
    page,
    blogCategory.name,
    "Delete blog category",
    blogCategory.slug,
  );
});

test("settings load, validate, and save", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/settings");
  await expect(
    page.getByRole("heading", { level: 1, name: "Settings" }),
  ).toBeVisible();
  await expectNoSeriousA11yIssues(page);
  await field(page, "WhatsApp number").fill("12");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Digits only, 8 to 15.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText(/Profile saved/)).toBeVisible();
});
