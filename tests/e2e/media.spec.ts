import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test, type Page } from "@playwright/test";
import { env } from "../../src/env-node";
import {
  DRIVER_LABELS,
  type MediaDriver,
} from "../../src/lib/media/storage-config";

// The media library, end to end: upload, use a file in a post, and see that it
// can't be deleted until the post lets go of it.
const EMAIL = env.E2E_ADMIN_EMAIL;
const PASSWORD = env.E2E_ADMIN_PASSWORD;

test.describe.configure({ timeout: 90_000 });
// Each step waits for the server to store something, not only for a render.
const expect = baseExpect.configure({ timeout: 15_000 });
test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.");

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

// Bigger than one piece of a download, as a cloud store is read back to check
// it. Not a picture: the browser makes those smaller before it sends them.
const BIG_PDF = Buffer.concat([
  Buffer.from("%PDF-1.4\n"),
  Buffer.alloc(300_000),
]);

/** 20 by 60 pixels. */
const TALL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABQAAAA8CAIAAADpFA0BAAAAKUlEQVR42u3LMQ0AAAgDsOlCG5bxgAdemvRtuuYssizLsizLsizL8se8LbOsek+J0voAAAAASUVORK5CYII=",
  "base64",
);

async function signIn(page: Page) {
  await page.goto("/admin/sign-in");
  await page.getByLabel(/^Email/).fill(EMAIL ?? "");
  await page.getByLabel(/^Password/).fill(PASSWORD ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

async function expectAccessible(page: Page) {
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

test("a file is uploaded, used, protected and deleted", async ({
  page,
}, info) => {
  const stamp = `${info.project.name}-${Date.now().toString(36)}`;
  const file = `e2e-${stamp}.png`;
  const title = `E2E media ${stamp}`;
  await signIn(page);

  await page.goto("/admin/media");
  const upload = page.getByRole("dialog", { name: "Upload files" });
  await expect(async () => {
    await page.getByRole("button", { name: "Upload files" }).click();
    await expect(upload).toBeVisible({ timeout: 1000 });
  }).toPass();
  await upload.locator("input[type=file]").setInputFiles([
    { name: file, mimeType: "image/png", buffer: PNG },
    {
      name: `fake-${stamp}.pdf`,
      mimeType: "application/pdf",
      buffer: Buffer.from("<html>not a pdf</html>"),
    },
  ]);
  await expect(upload.getByRole("status")).toHaveText(`${file} uploaded`);
  await expect(
    upload
      .getByRole("list", { name: "Uploads" })
      .getByText(/not a real \.pdf file/),
  ).toBeVisible();
  // What arrived is in a table; its name and alt text have their own window.
  const row = upload
    .getByRole("table", { name: "Uploaded files" })
    .getByRole("row", { name: file });
  await row.getByRole("button", { name: `Edit ${file}` }).click();
  const edit = page.getByRole("dialog", { name: "Edit file" });
  await expect(edit.getByLabel(/^File name/)).toHaveValue(file);
  await edit.getByLabel(/^Description/).fill("Written while uploading");
  await expectAccessible(page);
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await expect(row).toContainText("Written while uploading");
  // The box is back to how it was.
  await expect(upload.getByText("Saved", { exact: true })).toBeHidden();
  await expectAccessible(page);
  await page.keyboard.press("Escape");

  await page.goto(`/admin/media?searchTerm=${stamp}`);
  await expect(page.getByRole("list", { name: "Files" })).toBeVisible();
  await expect(page.getByRole("link", { name: /fake-/ })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole("link", { name: file }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(file);
  const fileUrl = page.url();
  await page.getByLabel(/^Description/).fill("A tiny test picture");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("File details saved.")).toBeVisible();
  await expectAccessible(page);

  // Use it as a cover, through the picker.
  await page.goto("/admin/blogs/new");
  await page.getByLabel(/^Title/).fill(title);
  await page.getByLabel(/^Slug/).fill(`e2e-media-${stamp}`);
  await page.getByLabel(/^Summary/).fill("Written by a test, then removed.");
  await page.getByRole("textbox", { name: "Post", exact: true }).fill("Text");
  await page.getByRole("button", { name: /^Choose cover image/ }).click();
  const picker = page.getByRole("dialog", { name: "Choose an image" });
  await picker.getByRole("searchbox").fill(stamp);
  await expect(picker.getByRole("list", { name: "Library" })).toBeVisible();
  await expect(
    picker.getByRole("list", { name: "Library" }).getByRole("listitem"),
  ).toHaveCount(1);
  await expectAccessible(page);
  const use = picker.getByRole("button", { name: "Use this image" });
  await expect(use).toBeDisabled();
  const picture = picker.getByRole("button", { name: file, exact: true });
  await picture.click();
  await expect(picture).toHaveAttribute("aria-pressed", "true");
  await expect(use).toBeEnabled();

  // The pencil beside the name opens the description over the window.
  await picker
    .getByRole("button", { name: `Edit the description of ${file}` })
    .click();
  const describe = page.getByRole("dialog", { name: "Describe the picture" });
  await expect(describe.getByLabel(/^Description/)).toHaveValue(
    "A tiny test picture",
  );
  await page.keyboard.press("Escape");
  await expect(describe).toBeHidden();
  await expect(picker).toBeVisible();
  await picker
    .getByRole("button", { name: `Edit the description of ${file}` })
    .click();
  await expect(describe.getByLabel(/^Description/)).toBeFocused();
  await describe.getByLabel(/^Description/).fill("A picture for the test");
  await expectAccessible(page);
  await describe.getByRole("button", { name: "Save description" }).click();
  await expect(describe).toBeHidden();
  await expect(picker.getByText("A picture for the test")).toBeVisible();

  // The address field can be put away again.
  await picker.getByRole("button", { name: /web address instead/ }).click();
  const address = picker.getByLabel("Web address of the picture");
  await address.fill("nonsense");
  await picker.getByRole("button", { name: "Show it" }).click();
  await expect(picker.getByRole("alert")).toBeVisible();
  await address.fill("");
  await expect(picker.getByRole("alert")).toBeHidden();
  await picker.getByRole("button", { name: "Close the address field" }).click();
  await expect(address).toBeHidden();

  // A double click needs no button.
  await picture.dblclick();
  await expect(picker).toBeHidden();
  await expect(page.getByLabel(/^Description \(alt text\)/)).toHaveValue(
    "A picture for the test",
  );
  await expect(
    page.getByRole("button", { name: "View the cover image full size" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create Bengali post" }).click();
  await expect(page).toHaveURL(/\/admin\/blogs\/(?!new)/, {
    timeout: 20_000,
  });

  await page.goto(fileUrl);
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete file" }),
  ).toBeDisabled();

  await page.goto(`/admin/blogs?searchTerm=${stamp}`);
  await page.getByRole("button", { name: `Actions for ${title}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirmPost = page.getByRole("dialog");
  await confirmPost.getByRole("textbox").fill(`e2e-media-${stamp}`);
  await confirmPost.getByRole("button", { name: /^Delete/ }).click();
  await expect(confirmPost).toBeHidden();

  await page.goto(fileUrl);
  await page.getByRole("button", { name: "Delete file" }).click();
  await page
    .getByRole("dialog", { name: "Delete this file?" })
    .getByRole("button", { name: "Delete file" })
    .click();
  await expect(page).toHaveURL(/\/admin\/media$/, { timeout: 20_000 });
  await page.goto(`/admin/media?searchTerm=${stamp}`);
  await expect(
    page.getByRole("heading", { name: "No files match" }),
  ).toBeVisible();
});

test("files and uploads need an admin", async ({ request }) => {
  expect((await request.get("/api/media")).status()).toBe(401);
  const key = "public/2026/12/anything-1.png";
  const put = await request.put(`/api/media/upload/tmp/${key}`, { data: PNG });
  expect(put.status()).toBe(401);
  // An upload is unchecked, so nobody may open it, and names can't climb out.
  for (const path of [`tmp/${key}`, key, "public/2026/12/%2e%2e%2fa.png"])
    expect((await request.get(`/media/${path}`)).status()).toBe(404);
});

test("a private file opens only for a signed-in admin", async ({
  page,
  browser,
}, info) => {
  const stamp = `private-${info.project.name}-${Date.now().toString(36)}`;
  await signIn(page);
  await page.goto("/admin/media");
  const upload = page.getByRole("dialog", { name: "Upload files" });
  await expect(async () => {
    await page.getByRole("button", { name: "Upload files" }).click();
    await expect(upload).toBeVisible({ timeout: 1000 });
  }).toPass();
  await upload.getByRole("radio", { name: /^Private/ }).check();
  await upload.locator("input[type=file]").setInputFiles({
    name: `${stamp}.png`,
    mimeType: "image/png",
    buffer: PNG,
  });
  await expect(upload.getByRole("status")).toHaveText(/ uploaded$/);
  await expectAccessible(page);

  await page.goto(`/admin/media?searchTerm=${stamp}&visibility=PRIVATE`);
  await page.getByRole("link", { name: stamp }).click();
  await expect(page.getByText("Signed-in admins only")).toBeVisible();
  const address = await page
    .getByRole("link", { name: /^Open/ })
    .getAttribute("href");
  expect(address).toContain("/private/");
  const file = new URL(address ?? "", page.url()).href;
  expect((await page.request.get(file)).status()).toBe(200);
  const stranger = await browser.newContext();
  expect((await stranger.request.get(file)).status()).toBe(404);
  await stranger.close();

  await page.getByRole("button", { name: "Delete file" }).click();
  await page
    .getByRole("dialog", { name: "Delete this file?" })
    .getByRole("button", { name: "Delete file" })
    .click();
  await expect(page).toHaveURL(/\/admin\/media$/, { timeout: 20_000 });
});

test("an admin changes and removes their profile picture", async ({
  page,
}, info) => {
  // One admin has one picture, so two projects would replace each other's.
  test.skip(info.project.name !== info.config.projects[0]?.name);
  const stamp = `profile-${Date.now().toString(36)}`;
  await signIn(page);
  await page.goto("/admin/media");
  const upload = page.getByRole("dialog", { name: "Upload files" });
  await expect(async () => {
    await page.getByRole("button", { name: "Upload files" }).click();
    await expect(upload).toBeVisible({ timeout: 1000 });
  }).toPass();
  await upload.locator("input[type=file]").setInputFiles({
    name: `${stamp}.png`,
    mimeType: "image/png",
    buffer: TALL_PNG,
  });
  await expect(upload.getByRole("status")).toHaveText(/ uploaded$/);

  await page.goto("/admin/account");
  const picture = page.getByRole("button", { name: "Change profile picture" });
  const image = picture.locator("img");
  await picture.click();
  const picker = page.getByRole("dialog", { name: "Choose an image" });
  await picker.getByRole("searchbox").fill(stamp);
  await picker
    .getByRole("button", { name: `${stamp}.png`, exact: true })
    .dblclick();
  await expect(page.getByText("Profile picture saved.")).toBeVisible();
  // It really is drawn, inside the circle, and in the menu of the account too.
  await expect
    .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThan(0);
  const circle = await image.boundingBox();
  expect(circle?.height).toBeCloseTo(circle?.width ?? 0, 0);
  await expect(page.locator(`img[src*="${stamp}"]`)).not.toHaveCount(1);
  await expectAccessible(page);
  await page.reload();
  await expect(image).toBeVisible();

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Profile picture removed.")).toBeVisible();
  await expect(image).toHaveCount(0);

  await page.goto(`/admin/media?searchTerm=${stamp}`);
  await page.getByRole("link", { name: stamp }).click();
  await page.getByRole("button", { name: "Delete file" }).click();
  await page
    .getByRole("dialog", { name: "Delete this file?" })
    .getByRole("button", { name: "Delete file" })
    .click();
  await expect(page).toHaveURL(/\/admin\/media$/, { timeout: 20_000 });
});

test("an admin chooses where new files go, and old ones keep working", async ({
  page,
}, info) => {
  // Three stores, two of them far away.
  test.setTimeout(240_000);
  // One setting for the whole site, so only one project may change it.
  test.skip(info.project.name !== info.config.projects[0]?.name);
  await signIn(page);
  const open = async () => {
    await page.goto("/admin/settings");
    await expect(async () => {
      await page.getByRole("tab", { name: "File storage" }).click();
      await expect(
        page.getByRole("radiogroup", { name: "Keep new files in" }),
      ).toBeVisible({ timeout: 1000 });
    }).toPass();
  };
  await open();
  await expectAccessible(page);
  const before = await page.getByRole("radio", { checked: true }).inputValue();
  const others = page.locator(
    `input[name=mediaDriver]:enabled:not([value="${before}"])`,
  );
  // Every store without its keys is shown, says why, and can't be chosen.
  for (const locked of await page
    .locator("label:has(input[name=mediaDriver]:disabled)")
    .all())
    await expect(locked).toContainText(/is not set|temporary|No Blob store/);

  const save = async (driver: string) => {
    await open();
    await page.locator(`input[name=mediaDriver][value="${driver}"]`).check();
    await page.getByRole("button", { name: "Save setting" }).click();
    await expect(page.getByText(/File storage saved/).first()).toBeVisible();
    await open();
    await expect(
      page.locator(`input[name=mediaDriver][value="${driver}"]`),
    ).toBeChecked();
  };
  // CI has the disk only; with keys in .env, every store takes its turn.
  const drivers = [
    before,
    ...(await others.evaluateAll((all) =>
      all.map((input) => (input as HTMLInputElement).value),
    )),
  ];
  const stamp = `store-${Date.now().toString(36)}`;
  const urls: string[] = [];
  try {
    for (const driver of drivers) {
      await save(driver);
      await page.goto("/admin/media");
      const upload = page.getByRole("dialog", { name: "Upload files" });
      await expect(async () => {
        await page.getByRole("button", { name: "Upload files" }).click();
        await expect(upload).toBeVisible({ timeout: 1000 });
      }).toPass();
      const name = `${stamp}-${driver}.pdf`;
      await upload
        .locator("input[type=file]")
        .setInputFiles({ name, mimeType: "application/pdf", buffer: BIG_PDF });
      await expect(upload.getByRole("status")).toHaveText(/ uploaded$/);
      await page.goto(`/admin/media?searchTerm=${name.slice(0, -4)}`);
      await page.getByRole("link", { name: name.slice(0, -4) }).click();
      const href = await page
        .getByRole("link", { name: /^Open/ })
        .getAttribute("href");
      urls.push(new URL(href ?? "", page.url()).href);
      await expect(
        page
          .getByRole("definition")
          .filter({ hasText: DRIVER_LABELS[driver as MediaDriver] }),
      ).toBeVisible();
    }
    // Whatever is chosen now, each file still opens from its own store.
    for (const url of urls) {
      const file = await page.request.get(url);
      expect(file.status()).toBe(200);
      expect((await file.body()).equals(BIG_PDF)).toBe(true);
    }
    await open();
    // The rest of the library can follow, which this test leaves to the admin.
    if (drivers.length > 1)
      await expect(
        page.getByRole("button", { name: /^Sync \d+ files? to / }),
      ).toBeEnabled();
  } finally {
    await save(before);
    for (let left = urls.length; left > 0; left--) {
      await page.goto(`/admin/media?searchTerm=${stamp}`);
      await page.getByRole("link", { name: stamp }).first().click();
      await page.getByRole("button", { name: "Delete file" }).click();
      await page
        .getByRole("dialog", { name: "Delete this file?" })
        .getByRole("button", { name: "Delete file" })
        .click();
      await expect(page).toHaveURL(/\/admin\/media$/, { timeout: 20_000 });
    }
  }
  for (const url of urls)
    expect((await page.request.get(url)).status()).toBe(404);
});
