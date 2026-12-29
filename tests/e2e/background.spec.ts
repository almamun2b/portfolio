import { test, type APIRequestContext, type Page } from "@playwright/test";
import { env } from "../../src/env-node";
import {
  BACKGROUNDS,
  BACKGROUND_INFO,
  type Background,
} from "../../src/lib/backgrounds";
import { OWNER_NAME } from "../../src/lib/owner";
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
  // Past Constellation 2 and Murmuration.
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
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

test("every background names its owner and the site", async ({ page }) => {
  for (const scene of BACKGROUNDS) {
    await choose(scene);
    await page.goto("/contact");
    await ready(page);
    await expect(page.locator("canvas[data-scene]"), scene).toHaveAttribute(
      "data-copyright",
      `${BACKGROUND_INFO[scene].label} © ${OWNER_NAME} · ${env.SITE_URL}`,
    );
  }
});

// The two Constellations draw with three.js, which countFrames() doesn't see.
for (const scene of BACKGROUNDS.filter((id) => !id.startsWith("constellation")))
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

/** How much lighter (or, on a light page, darker) than the page the scene is. */
async function light(page: Page) {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    // Not with fetch(): the page's security policy allows no data: addresses.
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const picture = await createImageBitmap(new Blob([bytes]));
    const { width, height } = picture;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    if (!context) throw new Error("No canvas");
    // The page's own colour, as one pixel behind the picture's.
    context.fillStyle = getComputedStyle(document.body).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    const luminance = (at: Uint8ClampedArray, i: number) =>
      0.2126 * (at[i] ?? 0) +
      0.7152 * (at[i + 1] ?? 0) +
      0.0722 * (at[i + 2] ?? 0);
    const ground = luminance(context.getImageData(0, 0, 1, 1).data, 0);
    context.drawImage(picture, 0, 0);
    const pixels = context.getImageData(0, 0, width, height).data;
    const off = new Float32Array(width * height)
      .map((_, i) => Math.abs(luminance(pixels, i * 4) - ground))
      .sort();
    return {
      average: off.reduce((sum, each) => sum + each, 0) / off.length,
      brightest: off[Math.floor(off.length * 0.99)] ?? 0,
    };
  }, png);
}

// A background must never compete with the text. The first scene, the one the
// owner measures the others by, has an average of 0.5 and 10 for its brightest
// hundredth, out of 255. Planets and rows of dots cover more than thin lines
// do, so their brightest hundredth may be a little more.
const LIMITS: Partial<
  Record<Background, { average: number; brightest: number }>
> = {
  "solar-system": { average: 3, brightest: 40 },
  "dot-cube": { average: 1.5, brightest: 30 },
};
const LINES = { average: 1.5, brightest: 20 };

test("every background stays in the background", async ({ page }) => {
  test.setTimeout(600_000);
  for (const scene of BACKGROUNDS) {
    await choose(scene);
    const limit = LIMITS[scene] ?? LINES;
    for (const theme of ["dark", "light"]) {
      await page.goto("/");
      await page.evaluate((name) => {
        localStorage.setItem("theme", name);
      }, theme);
      await page.reload();
      await ready(page);
      await page.addStyleTag({
        // Not the page's own glow either: only the scene is measured.
        content: `body *, body::before { visibility: hidden !important; }
          canvas[data-scene] { visibility: visible !important; }`,
      });
      for (const screens of theme === "dark" ? [0, 1.5] : [0]) {
        await page.evaluate((far) => {
          window.scrollTo(0, far * window.innerHeight);
        }, screens);
        await page.waitForTimeout(2500);
        const { average, brightest } = await light(page);
        const where = `${scene}, ${theme}, ${String(screens)} screens down`;
        expect.soft(average, where).toBeLessThan(limit.average);
        expect.soft(brightest, where).toBeLessThan(limit.brightest);
      }
    }
  }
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
  for (const scene of [
    "constellation",
    "constellation-2",
    "murmuration",
    "solar-system",
  ]) {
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
