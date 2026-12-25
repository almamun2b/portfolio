import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { env } from "../../src/env-node";
import { expectAccessible } from "./media-helpers";

// The UI kit shows every component, so it is where they are tested: each page
// is checked with axe, and the custom controls are worked by keyboard.
const EMAIL = env.E2E_ADMIN_EMAIL;
const PASSWORD = env.E2E_ADMIN_PASSWORD;

// In order on one worker; a failure signs in again and carries on.
test.describe.configure({ mode: "default", timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");

const SECTIONS = [
  "/buttons",
  "/loading",
  "/forms",
  "/uploads",
  "/dates",
  "/overlays",
  "/data",
  "/content",
  "/editor",
];

let page: Page;
const problems: string[] = [];

test.beforeAll(async ({ browser }, info) => {
  // One page for the whole file: signing in is rate limited.
  const context = await browser.newContext({
    baseURL: info.project.use.baseURL,
    viewport: info.project.use.viewport,
  });
  page = await context.newPage();
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await page.goto("/admin/sign-in");
  const field = (label: RegExp) =>
    page.getByLabel(label).filter({ visible: true });
  await field(/^Email/).fill(EMAIL ?? "");
  await field(/^Password/).fill(PASSWORD ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
});
test.afterAll(() => page.context().close());

const open = async (section: string) => {
  await page.goto(`/admin/ui-kit${section}`);
  await expect(
    page.getByRole("heading", { level: 1 }).filter({ visible: true }),
  ).toBeVisible();
  // Until its code has loaded, the editor shows the text but takes no clicks.
  if (section === "/editor")
    await expect(
      page.getByRole("textbox", { name: "Example article" }),
    ).toBeVisible();
};
const button = (name: string | RegExp) =>
  page.getByRole("button", { name }).filter({ visible: true });

test("the kit opens on its first section", async () => {
  await page.goto("/admin/ui-kit");
  await expect(page).toHaveURL(/\/admin\/ui-kit\/buttons$/);
});

for (const section of SECTIONS) {
  test(`kit page ${section} is accessible and fits`, async () => {
    problems.length = 0;
    await open(section);
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      axe.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
      ),
    ).toEqual([]);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, "no sideways scrolling").toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test("table rows can be selected one by one, as a range, and all at once", async () => {
  await open("/data");
  const all = page.getByRole("checkbox", { name: /Select all rows/ });
  const row = (n: string) =>
    page.getByRole("checkbox", { name: `Select Example item ${n}` });
  await row("02").check();
  await expect(all).toBeChecked({ indeterminate: true });
  await row("05").click({ modifiers: ["Shift"] });
  await expect(page.getByText("4 rows selected")).toBeVisible();
  await all.click();
  await expect(page.getByText("10 rows selected")).toBeVisible();
  await expect(all).toBeChecked();
  await all.click();
  await expect(
    page.getByRole("toolbar", { name: /selected rows/ }),
  ).toHaveCount(0);
});

test("each pagination example moves alone", async () => {
  await page.goto("/admin/ui-kit/data");
  const current = (name: string) =>
    page
      .getByRole("navigation", { name: `Example pages, ${name}` })
      .locator('[aria-current="page"]');
  await page
    .getByRole("navigation", { name: "Example pages, inline" })
    .getByRole("link", { name: /4$/ })
    .click();
  await expect(current("inline")).toHaveText("4");
  await expect(current("few pages")).toHaveText("2");
  await page
    .getByRole("navigation", { name: "Example pages, table foot" })
    .getByRole("link", { name: /2$/ })
    .click();
  await expect(current("table foot")).toHaveText("2");
  await expect(current("inline")).toHaveText("4");
  await expect(page.getByText("Example item 01")).toBeVisible();
});

test("a list can be sorted by keyboard, and a move can be cancelled", async () => {
  await open("/content");
  const list = page.getByRole("list", { name: "Project steps" });
  const first = () => list.getByRole("listitem").first();
  await page
    .getByRole("button", { name: "Reorder Discover", exact: true })
    .focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(first()).toContainText("Design");
  await page.keyboard.press("Escape");
  await expect(first()).toContainText("Discover");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(first()).toContainText("Design");
});

test("a list can be sorted by dragging", async () => {
  await open("/content");
  const list = page.getByRole("list", { name: "Project steps" });
  const handle = page.getByRole("button", {
    name: "Reorder Discover",
    exact: true,
  });
  await handle.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  const to = await page
    .getByRole("button", { name: "Reorder Build" })
    .boundingBox();
  if (!from || !to) throw new Error("The handles are not on screen");
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x + 10, to.y + to.height, { steps: 5 });
  await page.mouse.up();
  await expect(list.getByRole("listitem").nth(2)).toContainText("Discover");
});

test("emoji and special characters go in at the cursor of a field", async () => {
  await open("/content");
  const message = page.getByRole("textbox", { name: "Message" });
  await message.fill("Hi you");
  for (let step = 0; step < 3; step += 1) await message.press("ArrowLeft");
  await button("Add an emoji").click();
  const emoji = page.getByRole("dialog", { name: "Add an emoji" });
  const search = emoji.getByRole("textbox", { name: "Search emoji" });
  await expect(search).toBeFocused();
  await expect(emoji).toBeInViewport({ ratio: 1 });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await search.fill("rocket");
  await page.keyboard.press("Enter");
  await expect(emoji).toBeHidden();
  await expect(message).toHaveValue("Hi 🚀you");
  await expect(message).toBeFocused();

  // A button of its own shows the choice.
  await button(/^Mood/).click();
  const mood = page.getByRole("dialog", { name: "Choose a mood" });
  // The one used before is offered first.
  await expect(mood.getByRole("button", { name: "Recent" })).toBeVisible();
  await mood.getByRole("textbox").fill("grinning face");
  await page.keyboard.press("Enter");
  await expect(button(/^Mood/)).toHaveText(/😀/);

  const price = page.getByRole("textbox", { name: "Price" });
  await price.press("End");
  await button("Add a special character").click();
  await page.getByRole("textbox", { name: "Search characters" }).fill("taka");
  await page.keyboard.press("Enter");
  await expect(price).toHaveValue(/৳$/);
});

test("menus work by keyboard and Escape closes one layer at a time", async () => {
  await open("/overlays");
  await button("Size md").click();
  const dialog = page.getByRole("dialog", { name: "Edit details" });
  await expect(dialog).toBeVisible();
  const status = dialog.getByRole("combobox", { name: /Status/ });
  await status.focus();
  await page.keyboard.press("ArrowDown");
  await expect(status).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(status).toHaveAttribute("aria-expanded", "false");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(status).toContainText("Published");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button("Size md")).toBeFocused();
});

test("the editor's menus open in place, without sliding sideways", async () => {
  await open("/editor");
  for (const name of [
    "Block type",
    "Choose a font size",
    "Insert and more tools",
  ]) {
    const trigger = button(name).first();
    // A narrow toolbar keeps the font sizes in the + menu.
    if (name === "Choose a font size" && !(await trigger.isVisible())) continue;
    // Where the panel is in every frame it can be seen.
    const lefts = trigger.evaluate(
      (element) =>
        new Promise<number[]>((resolve) => {
          const panel = document.getElementById(
            element.getAttribute("popovertarget") ?? "",
          );
          const seen: number[] = [];
          const sample = () => {
            if (panel && Number(getComputedStyle(panel).opacity) > 0)
              seen.push(Math.round(panel.getBoundingClientRect().left));
            if (seen.length < 12) requestAnimationFrame(sample);
            else resolve(seen.filter((left) => left > 0));
          };
          element.addEventListener("click", () => {
            requestAnimationFrame(sample);
          });
        }),
    );
    await trigger.click();
    expect(new Set(await lefts).size, name).toBe(1);
    await page.keyboard.press("Escape");
  }
});

test("a picture in the editor is resized by a corner and by typing", async () => {
  await open("/editor");
  const picture = page.locator(".rte figure img");
  const box = async () => {
    const size = await picture.boundingBox();
    if (!size) throw new Error("The picture isn't on the page.");
    return size;
  };
  const ratio = async () => {
    const { width, height } = await box();
    return width / height;
  };
  await picture.click();
  const width = page.getByLabel("Width in pixels");
  const height = page.getByLabel("Height in pixels");
  await expect(width).toBeInViewport({ ratio: 1 });

  // By a corner: smaller, in the same proportions.
  const corner = page.locator('.rte-size [data-grip="se"]');
  await corner.scrollIntoViewIfNeeded();
  const before = await box();
  const shape = await ratio();
  const grip = await corner.boundingBox();
  if (!grip) throw new Error("There is no corner to drag.");
  const from = { x: grip.x + 12, y: grip.y + 12 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 30, from.y, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await box()).width))
    .toBe(Math.round(before.width) - 60);
  expect(await ratio()).toBeCloseTo(shape, 1);

  // By typing: the other side follows until the lock is off.
  await width.fill("160");
  await expect(height).toHaveValue(String(Math.round(160 / shape)));
  await button("Keep proportions").click();
  await height.fill("150");
  await expect(width).toHaveValue("160");
  const { width: wide, height: tall } = await box();
  expect([Math.round(wide), Math.round(tall)]).toEqual([160, 150]);
  await button("Original size").click();
  await expect.poll(ratio).toBeCloseTo(1.6, 1);
});

test("a side of a picture changes only that side when unlocked", async () => {
  await open("/editor");
  const picture = page.locator(".rte figure img");
  const size = async () => {
    const box = await picture.boundingBox();
    if (!box) throw new Error("The picture isn't on the page.");
    return [Math.round(box.width), Math.round(box.height)] as const;
  };
  const drag = async (side: string, x: number, y: number) => {
    const grip = page.locator(`.rte-size [data-grip="${side}"]`);
    await grip.scrollIntoViewIfNeeded();
    const box = await grip.boundingBox();
    if (!box) throw new Error(`There is no ${side} grip.`);
    await page.mouse.move(box.x + 12, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(box.x + 12 + x, box.y + 12 + y, { steps: 4 });
    await page.mouse.up();
  };
  await picture.click();
  await expect(page.getByLabel("Width in pixels")).toBeVisible();
  const [width, height] = await size();

  // Locked, a side keeps the shape.
  await drag("s", 0, -20);
  const [lockedWidth, lockedHeight] = await size();
  expect(lockedHeight).toBe(height - 20);
  expect(lockedWidth / lockedHeight).toBeCloseTo(width / height, 1);

  await button("Keep proportions").click();
  await drag("e", -20, 0);
  await expect.poll(size).toEqual([lockedWidth - 40, lockedHeight]);
  await drag("n", 0, 20);
  await expect.poll(size).toEqual([lockedWidth - 40, lockedHeight - 20]);
});

test("the toolbar aligns a picture, which starts in the middle", async () => {
  await open("/editor");
  await page.locator(".rte figure img").click();
  const figure = page.locator(".rte figure");
  await expect(page.getByLabel("Width in pixels")).toBeVisible();
  const gaps = () =>
    figure.evaluate((el) => {
      const outer = el.getBoundingClientRect();
      const inner = el.querySelector("img")?.getBoundingClientRect();
      return inner
        ? [inner.left - outer.left, outer.right - inner.right].map(Math.round)
        : [];
    });
  const align = async (label: string) => {
    // A narrow bar keeps the list in the `+` menu.
    const tool = page.getByRole("button", { name: "Alignment" });
    if (await tool.isVisible()) await tool.click();
    else {
      await button("Insert and more tools").click();
      await page.getByRole("menuitem", { name: "Align", exact: true }).click();
    }
    await page
      .getByRole("menuitem", { name: label })
      .filter({ visible: true })
      .click();
  };
  const [left, right] = await gaps();
  expect(Math.abs((left ?? 0) - (right ?? 9))).toBeLessThanOrEqual(1);
  await align("Align left");
  await expect.poll(async () => (await gaps())[0]).toBe(0);
  await align("Align right");
  await expect.poll(async () => (await gaps())[1]).toBe(0);
});

test("a font from the list goes on the selected words only", async () => {
  await open("/editor");
  const line = page.locator(".rte li p").first();
  await line.click({ clickCount: 3, position: { x: 20, y: 8 } });
  const control = page.getByRole("button", { name: /^Font: / });
  if (await control.isVisible()) {
    await expect(control).toHaveText("Font");
    await control.click();
    await page.getByRole("combobox", { name: "Search fonts" }).fill("space");
    await page.keyboard.press("Enter");
    await expect(control).toHaveText("Space Grotesk");
  } else {
    await button("Insert and more tools").click();
    await page.getByRole("menuitem", { name: "Space Grotesk" }).click();
  }
  await expect(line.locator("span")).toHaveCSS("font-family", /Space Grotesk/);
  await expect(
    page.locator(".rte .ProseMirror [style*=font-family]"),
  ).toHaveCount(1);
});

test("a one-time code is typed, pasted and corrected by box", async () => {
  await open("/forms");
  const four = page.getByRole("textbox", { name: "Four digits" });
  const boxes = (field: typeof four) =>
    field.locator("xpath=..").locator("[data-box]");
  await expect(boxes(four)).toHaveCount(4);
  await four.focus();
  await page.keyboard.type("1a23");
  await expect(boxes(four)).toHaveText(["1", "2", "3", ""]);
  await page.keyboard.type("4");
  await expect(page.getByText("Complete: 1234")).toBeVisible();

  // The arrows choose a box; typing replaces it and Backspace goes back.
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type("9");
  await expect(four).toHaveValue("1934");
  await page.keyboard.press("End");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(four).toHaveValue("19");

  const six = page.getByRole("textbox", { name: "Six digits, in two groups" });
  const paste = (text: string) =>
    six.evaluate((node, data) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text", data);
      node.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData, bubbles: true }),
      );
    }, text);
  await boxes(six).first().scrollIntoViewIfNeeded();
  const first = await boxes(six).first().boundingBox();
  if (!first) throw new Error("There is no first box.");
  await page.mouse.click(first.x + 10, first.y + 10);
  await expect(six).toBeFocused();
  await paste("482 913");
  await expect(boxes(six)).toHaveText(["4", "8", "2", "9", "1", "3"]);

  // With `letters` it takes both, as capitals.
  const mixed = page.getByRole("textbox", { name: "Eight letters and digits" });
  await mixed.focus();
  await page.keyboard.type("ab-12cd34");
  await expect(mixed).toHaveValue("AB12CD34");
});

test("a select can be searched from inside its dropdown", async () => {
  await open("/forms");
  const one = page.getByRole("combobox", { name: "One language" });
  const search = page.getByRole("combobox", { name: "Search One language" });
  await one.click();
  await expect(search).toBeFocused();
  await page.keyboard.type("ben");
  await expect(
    page.getByRole("listbox", { name: "One language" }).getByRole("option"),
  ).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(one).toContainText("Bengali");
  await expect(one).toBeFocused();

  const many = page.getByRole("combobox", { name: "Several languages" });
  await many.focus();
  await page.keyboard.press("g"); // Starts the search with this letter.
  const searchMany = page.getByRole("combobox", {
    name: "Search Several languages",
  });
  await expect(searchMany).toBeFocused();
  await expect(searchMany).toHaveValue("g");
  await page.keyboard.type("erm");
  await page.getByRole("option", { name: "German" }).click();
  await searchMany.fill("zzz");
  await expect(page.getByText("Nothing matches")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(searchMany).toBeHidden();
  await expect(many).toContainText("German");
});

test("a date is picked by keyboard and a limit is respected", async () => {
  await open("/dates");
  const trigger = button(/^Any day/);
  await trigger.click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(button(/^Any day: \d+ \w+ \d{4}/)).toBeFocused();

  await button(/^Up to today/).click();
  await expect(
    page.getByRole("dialog", { name: "Up to today" }).getByRole("grid"),
  ).toBeVisible();
  await button(/^Today$/).click();
  await expect(button(/^Up to today: \d/)).toBeVisible();
});

test("a pretend upload shows progress, fails, and can be retried", async () => {
  await open("/uploads");
  const file = {
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hi"),
  };
  const inputs = page.locator('label input[type="file"]');
  // The box shows the progress itself: neither it nor anything else moves.
  const places = () =>
    page
      .locator("main label, main h3")
      .evaluateAll((all) =>
        all.map((node) => JSON.stringify(node.getBoundingClientRect())),
      );
  await inputs.nth(0).scrollIntoViewIfNeeded();
  const before = await places();
  await inputs.nth(0).setInputFiles([file, file]);
  await expect(page.getByRole("progressbar")).toBeVisible();
  expect(await places()).toEqual(before);
  await expect(
    page.getByRole("status").getByText("2 files uploaded"),
  ).toBeAttached({ timeout: 10_000 });
  expect(await places()).toEqual(before);
  await inputs.nth(1).setInputFiles(file);
  await expect(page.getByText(/connection dropped/)).toBeVisible({
    timeout: 10_000,
  });
  await button("Try notes.txt again").click();
  await expect(
    page.getByRole("progressbar", { name: "Uploading notes.txt" }),
  ).toBeVisible();
  await inputs.nth(2).setInputFiles(file);
  await expect(page.getByText(/file type isn't allowed/)).toBeVisible();
});

// Here because this file is signed in already, and signing in is rate limited.
test("the back arrow leads to the list as it was left", async () => {
  const main = page.getByRole("main");

  // Opened directly: the plain list, by keyboard.
  await page.goto("/admin/projects/new");
  const toProjects = main
    .getByRole("link", { name: "Back to projects" })
    .first();
  await expect(toProjects).toHaveAttribute("href", "/admin/projects");
  await expectAccessible(page);
  await toProjects.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/projects$/);
  await expect(main.getByRole("link", { name: /^Back to/ })).toHaveCount(0);

  // From a list with a filter: that filter comes back.
  await page.goto("/admin/projects?limit=20&status=PUBLISHED");
  await main.getByRole("link", { name: "Add project" }).click();
  await expect(page).toHaveURL(/\/admin\/projects\/new$/);
  await toProjects.click();
  await expect(page).toHaveURL(/\/admin\/projects\?limit=20&status=PUBLISHED$/);

  // By way of another part of the admin: the plain list again.
  await page.goto("/admin/settings");
  await page.goto("/admin/blogs/new");
  await expect(
    main.getByRole("link", { name: "Back to posts" }).first(),
  ).toHaveAttribute("href", "/admin/blogs");
});
