import { expect, test, type Page } from "@playwright/test";
import {
  EMAIL,
  PASSWORD,
  adminSession,
  expectNoSeriousA11yIssues,
  signIn as signInAsAdmin,
} from "./helpers";

// Admin console flows. They need a seeded admin and a database, so they run
// only when E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD are set (CI seeds them).

test.describe.configure({ mode: "serial", timeout: 90_000 });

// Label locators also match hidden nodes, and React briefly keeps a hidden copy
// of any content it streams in. Ask for the visible field so a page that
// streams can't make these tests flaky.
const visibleField = (page: Page, label: RegExp) =>
  page.getByLabel(label).filter({ visible: true });

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/sign-in");
  await visibleField(page, /^Email/).fill(email);
  await visibleField(page, /^Password/).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("signed-out visitors are sent to the sign-in page", async ({ page }) => {
  await page.goto("/admin/users?searchTerm=x");
  await expect(page).toHaveURL(
    /\/admin\/sign-in\?next=%2Fadmin%2Fusers%3FsearchTerm%3Dx$/,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Admin sign-in" }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("cookies this app can't read just mean signed out", async ({
  context,
  page,
  baseURL,
}) => {
  // One under our own name (an old secret) and one under Auth.js's default
  // name (another app on the same localhost). Neither may break the page.
  const url = baseURL ?? "http://localhost:3100";
  await context.addCookies([
    { name: "portfolio-admin.session-token", value: "not-a-token", url },
    { name: "authjs.session-token", value: "not-a-token", url },
  ]);
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/sign-in/);
  await expect(visibleField(page, /^Email/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("the sign-in page has no serious accessibility issues", async ({
  page,
}) => {
  await page.goto("/admin/sign-in");
  await expectNoSeriousA11yIssues(page);
});

test("a wrong password gives one generic message", async ({ page }) => {
  // A throwaway address keeps this test from using up the admin's attempts.
  await signIn(
    page,
    `nobody-${String(Date.now())}@example.com`,
    "wrong-password-1",
  );
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/sign-in/);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the sign-in form is in the prerendered HTML", async ({ page }) => {
    // A form that streams in behind <Suspense> only becomes visible once a
    // script moves it into place; this one must be there on the first paint.
    await page.goto("/admin/sign-in");
    await expect(page.getByLabel(/^Email/)).toHaveCount(1);
    await expect(page.getByLabel(/^Email/)).toBeVisible();
    await expect(page.getByLabel(/^Password/)).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });
});

test("the password field can be shown and hidden", async ({ page }) => {
  await page.goto("/admin/sign-in");
  const input = visibleField(page, /^Password/);
  await input.fill("hunter2-hunter2");
  await expect(input).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(input).toHaveAttribute("type", "text");
});

test.describe("signed in", () => {
  test.skip(!EMAIL || !PASSWORD, "set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD");

  test("manage a user end to end", async ({ page }, testInfo) => {
    const stamp = `${testInfo.project.name}-${String(Date.now())}`;
    const email = `e2e-${stamp}@example.com`;
    const password = "E2e-secret-pass-1";
    // Both projects run at once against one database, and failed runs can leave
    // users behind: names must be unique per run.
    const person = `E2E Person ${stamp}`;
    const renamed = `E2E Renamed ${stamp}`;

    await signIn(page, EMAIL ?? "", PASSWORD ?? "");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Welcome back",
    );
    await expectNoSeriousA11yIssues(page);

    // Navigation: the drawer on phones, the sidebar from lg.
    const nav = page.getByRole("navigation", { name: "Admin" });
    if (testInfo.project.name === "mobile") {
      await expect(nav).toBeHidden();
      await page.getByRole("button", { name: "Open navigation" }).click();
    }
    await nav.getByRole("link", { name: "Users" }).click();
    await expect(page).toHaveURL(/\/admin\/users$/);
    // The new page's own title, not the last one's.
    await expect(page).toHaveTitle(/Users/);
    await expectNoSeriousA11yIssues(page);

    // Create, with client-side validation first.
    await page.getByRole("button", { name: "Add user" }).first().click();
    const add = page.getByRole("dialog", { name: "Add user" });
    await add.getByRole("button", { name: "Create user" }).click();
    await expect(add.getByText(/Enter a name/)).toBeVisible();
    await add.getByLabel(/^Full name/).fill(person);
    await add.getByLabel(/^Email/).fill(email);
    await add.getByLabel(/^Password/).fill(password);
    await add.getByLabel(/^Confirm password/).fill(password);
    await add.getByRole("button", { name: "Create user" }).click();
    await expect(page.getByText("User created.")).toBeVisible();
    await expect(page.getByRole("link", { name: person })).toBeVisible();

    // Search narrows the table and lands in the URL.
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    await expect(page).toHaveURL(/searchTerm=e2e-/);

    // Edit.
    await page.getByRole("button", { name: `Actions for ${person}` }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const edit = page.getByRole("dialog", { name: "Edit user" });
    await edit.getByLabel(/^Full name/).fill(renamed);
    await edit.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("link", { name: renamed })).toBeVisible();

    // Disable, then enable.
    await page.getByRole("button", { name: `Actions for ${renamed}` }).click();
    await page.getByRole("menuitem", { name: "Disable" }).click();
    await page.getByRole("button", { name: "Disable user" }).click();
    await expect(page.getByText("User disabled and signed out.")).toBeVisible();
    await page.getByRole("button", { name: `Actions for ${renamed}` }).click();
    await page.getByRole("menuitem", { name: "Enable" }).click();
    await page.getByRole("button", { name: "Enable user" }).click();
    await expect(page.getByText("User enabled.")).toBeVisible();

    // Delete needs the email typed.
    await page.getByRole("button", { name: `Actions for ${renamed}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const del = page.getByRole("dialog", { name: `Delete ${renamed}` });
    await expect(
      del.getByRole("button", { name: "Delete user" }),
    ).toBeDisabled();
    await del.getByLabel(/Type/).fill(email);
    await del.getByRole("button", { name: "Delete user" }).click();
    await expect(page.getByText("User deleted.")).toBeVisible();

    // Your own row can't be disabled or deleted.
    await page.goto("/admin/users");
    await page
      .getByRole("button", { name: /^Actions for / })
      .first()
      .waitFor();
    await page
      .getByRole("searchbox", { name: "Search users" })
      .fill(EMAIL ?? "");
    // Wait for the search debounce and the filtered response: the first row
    // during the transition is still the stale list.
    await expect(
      page.getByRole("button", { name: /^Actions for / }),
    ).toHaveCount(1);
    await page
      .getByRole("button", { name: /^Actions for / })
      .first()
      .click();
    await expect(
      page.getByRole("menuitem", { name: "Delete" }),
    ).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");

    // Log out, and the console is closed again. The account menu lives at
    // the bottom of the sidebar, which is the drawer on phones.
    if (testInfo.project.name === "mobile") {
      await page.getByRole("button", { name: "Open navigation" }).click();
    }
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/admin\/sign-in/);
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin\/sign-in/);
  });

  test("rows per page is a dropdown that updates the URL", async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto("/admin/audit-log");
    const rows = page.getByLabel("Rows per page");
    await expect(rows.locator("option")).toHaveText([
      "10",
      "20",
      "30",
      "40",
      "50",
      "100",
    ]);
    await rows.selectOption("20");
    await expect(page).toHaveURL(/\/admin\/audit-log\?limit=20$/);
    await expect(rows).toHaveValue("20");
    await rows.selectOption("10");
    await expect(page).toHaveURL(/\/admin\/audit-log$/);
  });

  test("coming-soon modules and the audit log render", async ({ page }) => {
    await signInAsAdmin(page);
    await page.goto("/admin/professions");
    // By role: React streams the page through a hidden segment that briefly
    // coexists with the swapped-in copy, which a text locator would also match.
    await expect(
      page.getByRole("heading", { name: "This module is on the way" }),
    ).toBeVisible();
    await expectNoSeriousA11yIssues(page);
    await page.goto("/admin/audit-log");
    await expect(
      page.getByRole("heading", { level: 1, name: "Audit log" }),
    ).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  });

  test("every list can be read to its last row and page link", async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const { width = 0 } = page.viewportSize() ?? {};
    for (const path of [
      "projects",
      "project-categories",
      "blogs",
      "blog-categories",
      "messages",
      "users",
      "audit-log",
    ]) {
      await page.goto(`/admin/${path}`);
      const row = page.getByRole("table").getByRole("row").last();
      // An empty list has no table.
      if ((await row.count()) === 0) continue;
      await row.scrollIntoViewIfNeeded();
      for (const cell of await row.getByRole("cell").all()) {
        await expect(cell, path).toBeInViewport();
        const box = await cell.boundingBox();
        expect(box?.x, path).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0), path).toBeLessThanOrEqual(
          width,
        );
      }
      const foot = page.getByText(/^Showing/).filter({ visible: true });
      await foot.scrollIntoViewIfNeeded();
      await expect(foot, path).toBeInViewport();
    }
  });

  test("a page arrives finished, with nothing filled in later", async ({
    page,
  }) => {
    await signInAsAdmin(page);
    for (const [path, text] of [
      ["/admin", "Recent activity"],
      ["/admin/users", "Users"],
    ] as const) {
      // The first response, before any script runs.
      const html = await (await page.request.get(path)).text();
      expect(html, `${path}: sidebar nav`).toContain('aria-label="Admin"');
      expect(html, `${path}: top bar`).toContain('aria-label="Breadcrumb"');
      expect(html, `${path}: content`).toContain(text);
      // React hides content it swaps in by script in elements like this one.
      expect(html, `${path}: hidden parts`).not.toContain('<div hidden id="S:');
      expect(html, `${path}: placeholder`).not.toContain(">Loading account<");
    }
  });

  test("a collapsed sidebar stays collapsed after a reload", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "mobile",
      "the collapsible sidebar is desktop-only (lg and up)",
    );
    const scriptWarnings: string[] = [];
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        message.text().includes("Encountered a script tag")
      ) {
        scriptWarnings.push(message.text());
      }
    });
    await signInAsAdmin(page);
    const sidebar = page.locator("#admin-sidebar");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(sidebar).toHaveCSS("width", "72px");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute(
      "data-admin-sidebar",
      "collapsed",
    );
    await expect(sidebar).toHaveCSS("width", "72px");
    expect(scriptWarnings).toEqual([]);
    await expect(
      page.getByRole("button", { name: "Expand sidebar" }),
    ).toHaveAttribute("aria-expanded", "false");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(sidebar).toHaveCSS("width", "256px");
  });
});

test.describe("list controls", () => {
  test.skip(!EMAIL || !PASSWORD, "set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD");

  test("a search and a filter chosen at once both count, and Enter doesn't reload", async ({
    page,
  }) => {
    await signInAsAdmin(page);
    await page.goto("/admin/users");
    const search = page.getByRole("searchbox", { name: "Search users" });
    await expect
      .poll(() =>
        search.evaluate((node) =>
          Object.keys(node).some((key) => key.startsWith("__reactProps")),
        ),
      )
      .toBe(true);
    await page.evaluate(() => {
      document.body.dataset.same = "yes";
    });
    // The server takes its time, so the filter is chosen before the answer.
    await page.route(/\/admin\/users\?/, async (route) => {
      await new Promise((done) => setTimeout(done, 700));
      await route.continue();
    });
    await search.fill("e2e");
    await search.press("Enter");
    await page.getByLabel("Filter by status").selectOption("ACTIVE");
    await expect(page).toHaveURL(/searchTerm=e2e&status=ACTIVE$/);
    await expect(search).toHaveValue("e2e");
    await expect(page.locator("body")).toHaveAttribute("data-same", "yes");
  });

  test("a filter works without JavaScript", async ({ browser }, info) => {
    const context = await browser.newContext({
      baseURL: info.project.use.baseURL,
      javaScriptEnabled: false,
      storageState: await adminSession(),
    });
    const page = await context.newPage();
    await page.goto("/admin/users?searchTerm=e2e");
    await page.getByLabel("Filter by status").selectOption("ACTIVE");
    await page.getByRole("button", { name: "Apply" }).first().click();
    await expect(page).toHaveURL(/status=ACTIVE&searchTerm=e2e$/);
    await context.close();
  });
});
