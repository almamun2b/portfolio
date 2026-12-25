import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, type Page } from "@playwright/test";
import { env } from "../../src/env-node";

// Shared by the two specs of the media library.
export const EMAIL = env.E2E_ADMIN_EMAIL;
export const PASSWORD = env.E2E_ADMIN_PASSWORD;

// Each step waits for the server to store something, not only for a render.
export const expect = baseExpect.configure({ timeout: 15_000 });

export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

type Cookies = Awaited<ReturnType<ReturnType<Page["context"]>["cookies"]>>;
let session: Cookies | null = null;

/**
 * Signs in once per worker and uses that session again: the site allows 30
 * sign-ins in 15 minutes from one address, and the whole suite runs from one.
 */
export async function signIn(page: Page) {
  if (session) {
    await page.context().addCookies(session);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin$/);
    return;
  }
  await page.goto("/admin/sign-in");
  await page.getByLabel(/^Email/).fill(EMAIL ?? "");
  await page.getByLabel(/^Password/).fill(PASSWORD ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  session = await page.context().cookies();
}

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
  ).toEqual([]);
  // Nothing is wider than the screen.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

/** Opens the upload window of the library; a press before the page is ready is tried again. */
export async function openUpload(page: Page) {
  await page.goto("/admin/media");
  const upload = page.getByRole("dialog", { name: "Upload files" });
  await expect(async () => {
    await page.getByRole("button", { name: "Upload files" }).click();
    await expect(upload).toBeVisible({ timeout: 1000 });
  }).toPass();
  return upload;
}
