import { test, type APIRequestContext, type Page } from "@playwright/test";
import { BACKGROUNDS } from "../../src/lib/backgrounds";
import {
  EMAIL,
  PASSWORD,
  adminSession,
  expect,
  expectAccessible,
  expectNoSeriousA11yIssues,
  signIn,
} from "./helpers";

// Changes the one background of the site, so it runs after the other tests and
// on one device only (playwright.config.ts).
test.describe.configure({ mode: "serial", timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");

let admin: APIRequestContext;
let before = "";

const choose = async (background: string) => {
  const saved = await admin.put("/api/settings/background", {
    data: { background },
  });
  expect(saved.status()).toBe(200);
};
const ready = (page: Page) =>
  expect(page.locator("canvas[data-scene][data-ready]")).toHaveCount(1);

/** Counts every picture the scene draws, in `window.drawn`. */
const countFrames = (page: Page) =>
  page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its own context below
    const draw = gl.drawArraysInstanced;
    Object.assign(window, { drawn: 0 });
    gl.drawArraysInstanced = function (...args) {
      (window as unknown as { drawn: number }).drawn += 1;
      draw.apply(this, args);
    };
  });
const drawn = (page: Page) =>
  page.evaluate(() => (window as unknown as { drawn: number }).drawn);

test.beforeAll(async ({ playwright }, info) => {
  test.skip(info.project.name !== "order-desktop", "there is one background");
  admin = await playwright.request.newContext({
    baseURL: info.project.use.baseURL,
    storageState: await adminSession(),
  });
  const settings = (await (await admin.get("/api/settings")).json()) as {
    data: { background: string };
  };
  before = settings.data.background;
});

test.afterAll(async () => {
  if (!before) return;
  await choose(before);
  await admin.dispose();
});

test("an admin chooses a background, and every public page has it", async ({
  page,
}) => {
  await choose("constellation");
  await signIn(page);
  await page.goto("/admin/settings");
  await page.getByRole("tab", { name: "Background" }).click();
  const panel = page.getByRole("tabpanel", { name: "Background" });
  // The preview, and a picture of each.
  await expect(panel.locator("canvas[data-ready]")).toHaveCount(
    BACKGROUNDS.length + 1,
  );
  await panel.getByRole("radio", { name: /Constellation \(in use\)/ }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("radio", { name: /Light loom/ })).toBeChecked();
  await expect(panel.locator("canvas[data-ready]")).toHaveCount(
    BACKGROUNDS.length + 1,
  );
  await expectAccessible(page);

  // Nothing changes for visitors before it is saved.
  expect(await (await page.request.get("/about")).text()).toContain(
    'data-scene="constellation"',
  );
  await panel.getByRole("button", { name: "Save setting" }).click();
  await expect(page.getByText(/Background saved/)).toBeVisible();
  for (const path of ["/", "/about", "/blog", "/contact"])
    expect(await (await page.request.get(path)).text(), path).toContain(
      'data-scene="loom"',
    );
});

test("a page loads the code of its own background only", async ({ page }) => {
  const three = async (scene: string) => {
    await choose(scene);
    const files: Promise<string>[] = [];
    page.removeAllListeners("response");
    page.on("response", (response) => {
      if (response.request().resourceType() === "script")
        files.push(response.text().catch(() => ""));
    });
    await page.goto("/contact");
    await ready(page);
    return (await Promise.all(files)).some((code) =>
      code.includes("WebGLRenderer"),
    );
  };
  expect(await three("constellation")).toBe(true);
  expect(await three("orrery")).toBe(false);
});

for (const scene of [
  "murmuration",
  "loom",
  "orrery",
  "glass-web",
  "code-web",
  "solar-system",
])
  test(`${scene} moves, and stops when animations are paused`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await choose(scene);
    await countFrames(page);
    await page.goto("/contact");
    await ready(page);
    const start = await drawn(page);
    await expect.poll(() => drawn(page)).toBeGreaterThan(start + 3);
    await expectNoSeriousA11yIssues(page);

    await page.getByRole("button", { name: "Pause animations" }).click();
    await page.waitForTimeout(300);
    const paused = await drawn(page);
    await page.waitForTimeout(700);
    expect(await drawn(page)).toBe(paused);

    await page.getByRole("button", { name: "Play animations" }).click();
    await expect.poll(() => drawn(page)).toBeGreaterThan(paused + 3);
    expect(errors).toEqual([]);
  });

test("reduced motion gets one still picture", async ({ page }) => {
  await choose("orrery");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await countFrames(page);
  await page.goto("/contact");
  await ready(page);
  await page.waitForTimeout(300);
  const still = await drawn(page);
  expect(still).toBeGreaterThan(0);
  await page.waitForTimeout(700);
  expect(await drawn(page)).toBe(still);
});

test("without WebGL the page is the same, minus the background", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  for (const scene of ["constellation", "murmuration", "solar-system"]) {
    await choose(scene);
    const code = page.waitForResponse((response) =>
      new URL(response.url()).pathname.endsWith(".js"),
    );
    await page.goto("/contact");
    await code;
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(page.locator("canvas[data-ready]")).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
