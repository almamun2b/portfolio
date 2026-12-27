import { test } from "@playwright/test";
import {
  DRIVER_LABELS,
  type MediaDriver,
} from "../../src/lib/media/storage-config";
import {
  EMAIL,
  expect,
  expectAccessible,
  openUpload,
  PASSWORD,
  PNG,
  signIn,
} from "./helpers";

// The media library, end to end: upload, use a file in a post, and see that it
// can't be deleted until the post lets go of it.
test.describe.configure({ timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.");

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

test("a file is uploaded, used, protected and deleted", async ({
  page,
}, info) => {
  const stamp = `${info.project.name}-${Date.now().toString(36)}`;
  const name = `e2e-${stamp}`;
  const file = `${name}.png`;
  const title = `E2E media ${stamp}`;
  await signIn(page);

  const upload = await openUpload(page);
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
  // Two names: the library's own, and the one in the link. No random letters.
  await expect(edit.getByLabel(/^Name/)).toHaveValue(name);
  await expect(edit.getByLabel(/^File name/)).toHaveValue(name);
  await edit.getByLabel(/^Alt text/).fill("Written while uploading");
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
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const fileUrl = page.url();
  await page.getByLabel(/^Alt text/).fill("A tiny test picture");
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
  const picture = picker.getByRole("button", {
    name,
    exact: true,
  });
  await picture.click();
  await expect(picture).toHaveAttribute("aria-pressed", "true");
  await expect(use).toBeEnabled();

  // The pencil beside the name opens the alt text over the window.
  await picker
    .getByRole("button", { name: `Edit the alt text (description) of ${name}` })
    .click();
  const describe = page.getByRole("dialog", {
    name: "Alt text (image description)",
  });
  await expect(describe.getByLabel(/^Alt text/)).toHaveValue(
    "A tiny test picture",
  );
  await page.keyboard.press("Escape");
  await expect(describe).toBeHidden();
  await expect(picker).toBeVisible();
  await picker
    .getByRole("button", { name: `Edit the alt text (description) of ${name}` })
    .click();
  await expect(describe.getByLabel(/^Alt text/)).toBeFocused();
  await describe.getByLabel(/^Alt text/).fill("A picture for the test");
  await expectAccessible(page);
  await describe.getByRole("button", { name: "Save alt text" }).click();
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
  await expect(page.getByLabel(/^Alt text/)).toHaveValue(
    "A picture for the test",
  );
  await expect(
    page.getByRole("button", { name: "View the cover image full size" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create Bengali post" }).click();
  await expect(page).toHaveURL(/\/admin\/blogs\/new\?post=/, {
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
  const upload = await openUpload(page);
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
  const upload = await openUpload(page);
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
  await picker.getByRole("button", { name: stamp, exact: true }).dblclick();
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

  const unused = async () => {
    const answer = await page.request.get(
      `/api/media?usage=UNUSED&searchTerm=${stamp}`,
    );
    return ((await answer.json()) as { data: unknown[] }).data.length;
  };
  expect(await unused()).toBe(0);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Profile picture removed.")).toBeVisible();
  expect(await unused()).toBe(1);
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
      const upload = await openUpload(page);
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

test("the filters are cleared with one press, and the sorting stays", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/admin/media?sortBy=name&sortOrder=asc");
  const clear = page.getByRole("link", { name: "Clear filters" });
  const kind = page.getByLabel("Filter by type");
  const usage = page.getByLabel("Filter by use");
  await expect(usage).toBeVisible();
  await expect(clear).toHaveCount(0);
  await kind.selectOption("IMAGE");
  await expect(page).toHaveURL(/kind=IMAGE/);
  await usage.selectOption("UNUSED");
  await expect(page).toHaveURL(/usage=UNUSED/);
  await expect(clear.first()).toBeVisible();
  await expectAccessible(page);
  await clear.first().click();
  await expect(page).toHaveURL(/\/admin\/media\?sortBy=name&sortOrder=asc$/);
  await expect(kind).toHaveValue("");
  await expect(clear).toHaveCount(0);
  // The filters that were cleared don't come back with the next one.
  await kind.selectOption("VIDEO");
  await expect(page).toHaveURL(/kind=VIDEO/);
  expect(page.url()).not.toContain("usage");
});

test("the window to choose a picture loads more as it is scrolled", async ({
  page,
}) => {
  const TOTAL = 60;
  const asked: number[] = [];
  let broken = true;
  await page.route("**/api/media?*", async (route) => {
    const query = new URL(route.request().url()).searchParams;
    const [at, limit] = [Number(query.get("page")), Number(query.get("limit"))];
    asked.push(at);
    if (at === 3 && broken) {
      await route.fulfill({ status: 500, json: {} });
      return;
    }
    const left = Math.min(limit, TOTAL - (at - 1) * limit);
    await route.fulfill({
      json: {
        data: Array.from({ length: left }, (_, index) => {
          const id = `file-${String((at - 1) * limit + index + 1)}`;
          return {
            id,
            name: id,
            fileName: `${id}.png`,
            alt: null,
            kind: "IMAGE",
            visibility: "PUBLIC",
            url: "/icon.png",
            optimizable: false,
            driver: "LOCAL",
            mimeType: "image/png",
            size: 100,
            width: 20,
            height: 20,
            duration: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          };
        }),
        meta: { page: at, limit, total: TOTAL, totalPage: TOTAL / limit },
      },
    });
  });
  await signIn(page);
  await page.goto("/admin/blogs/new");
  await page.getByRole("button", { name: /^Choose cover image/ }).click();
  const picker = page.getByRole("dialog", { name: "Choose an image" });
  const files = picker
    .getByRole("list", { name: "Library" })
    .getByRole("listitem");
  await expect(files.first()).toBeVisible();
  await page.waitForTimeout(500);
  const first = await files.count();
  expect(first).toBeLessThan(TOTAL);

  // What is there stays when the next files can't be had.
  const down = async () => {
    await files.last().hover();
    await page.mouse.wheel(0, 3000);
  };
  const failed = picker.getByText("The next files could not load.");
  await expect(async () => {
    await down();
    await expect(failed).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(files).toHaveCount(24);
  broken = false;
  await picker.getByRole("button", { name: "Try again" }).click();
  await expect(async () => {
    await down();
    await expect(files).toHaveCount(TOTAL, { timeout: 500 });
  }).toPass();
  await expect(picker.getByRole("button", { name: "Show more" })).toHaveCount(
    0,
  );
  expect(asked.filter((at) => at !== 3)).toEqual([1, 2, 4, 5]);
});
