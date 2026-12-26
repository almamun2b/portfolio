import { readFile, rename, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import {
  expect as baseExpect,
  request,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { env } from "../../src/env-node";

// Shared by the specs that need a signed-in admin or an accessibility check.
export const EMAIL = env.E2E_ADMIN_EMAIL;
export const PASSWORD = env.E2E_ADMIN_PASSWORD;

// Each step waits for the server to store something, not only for a render.
export const expect = baseExpect.configure({ timeout: 15_000 });

export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

type Session = Awaited<ReturnType<BrowserContext["storageState"]>>;

/** Signs in through the endpoint the form posts to. */
export async function signInByRequest(api: APIRequestContext) {
  const csrf = (await (await api.get("/api/auth/csrf")).json()) as {
    csrfToken: string;
  };
  return api.post("/api/auth/callback/credentials", {
    form: {
      csrfToken: csrf.csrfToken,
      email: EMAIL ?? "",
      password: PASSWORD ?? "",
    },
    maxRedirects: 0,
  });
}

/**
 * The admin's session, one for the whole run. The site allows 30 sign-ins in 15
 * minutes from one address, and every test comes from the same one: a session
 * for each worker used that up as soon as a few tests were tried again. It is
 * kept in the output folder, which Playwright empties before each run.
 * Tests that sign out make a session of their own.
 */
export async function adminSession(): Promise<Session> {
  const { outputDir, use } = test.info().project;
  const file = path.join(outputDir, ".admin-session.json");
  const kept = await readFile(file, "utf8").catch(() => null);
  if (kept) return JSON.parse(kept) as Session;

  const context = await request.newContext({ baseURL: use.baseURL });
  const response = await signInByRequest(context);
  expect(response.headers()["set-cookie"], "admin sign-in").toContain(
    "session-token",
  );
  const session = await context.storageState();
  await context.dispose();
  // Renamed into place, so another worker never reads half a file.
  const part = `${file}.${String(process.pid)}`;
  await mkdir(outputDir, { recursive: true });
  await writeFile(part, JSON.stringify(session));
  await rename(part, file);
  return session;
}

/** Opens the dashboard as the admin. */
export async function signIn(page: Page) {
  await page.context().addCookies((await adminSession()).cookies);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin$/);
}

/** Violations of WCAG 2.2 AA, once the page has come to rest. */
export async function a11yViolations(page: Page) {
  // The title arrives with the page, a moment after the address changes.
  await expect(page).toHaveTitle(/\S/);
  // Halfway through a fade, text is paler than it will be.
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        .filter(
          (motion) =>
            motion.timeline === document.timeline &&
            motion.playState === "running" &&
            motion.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map((motion) => motion.finished),
    );
  });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  return violations;
}

export async function expectNoSeriousA11yIssues(page: Page, what?: string) {
  expect(
    (await a11yViolations(page))
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`),
    what,
  ).toEqual([]);
}

/** No serious problem, and nothing wider than the screen. */
export async function expectAccessible(page: Page) {
  await expectNoSeriousA11yIssues(page);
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
