import { expect, test, type Page } from "@playwright/test";
import {
  EMAIL,
  PASSWORD,
  a11yViolations,
  expectAccessible,
  signIn,
} from "./helpers";

// The UI kit shows every component, so it is where they are tested: each page
// is checked with axe, and the custom controls are worked by keyboard.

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
  // One page for the whole file.
  const context = await browser.newContext({
    baseURL: info.project.use.baseURL,
    viewport: info.project.use.viewport,
  });
  page = await context.newPage();
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await signIn(page);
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

for (const section of SECTIONS) {
  test(`kit page ${section} is accessible and fits`, async () => {
    problems.length = 0;
    await open(section);
    const violations = await a11yViolations(page);
    expect(
      violations.map(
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
