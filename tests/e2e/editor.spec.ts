import type { Editor } from "@tiptap/core";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { EMAIL, PASSWORD, expectNoSeriousA11yIssues, signIn } from "./helpers";

// Every tool of the rich text editor, on its page of the UI kit: what it does
// to the HTML, from the toolbar or the + menu (whichever the width leaves it
// in) and by keyboard.

test.describe.configure({ mode: "default", timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");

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
  await signIn(page);
});
test.afterAll(() => page.context().close());
test.afterEach(() => {
  expect(problems.splice(0)).toEqual([]);
});

const text = () => page.getByRole("textbox", { name: "Example article" });
const bar = () => page.getByRole("toolbar", { name: /formatting/ });
const html = async () =>
  (await page.getByLabel("HTML", { exact: true }).textContent()) ?? "";
const stored = (part: string | RegExp) =>
  part instanceof RegExp
    ? expect.poll(html).toMatch(part)
    : expect.poll(html).toContain(part);

/** Nothing is left to happen: the editor's own selection is the one on screen. */
async function settled() {
  // Closing a window, changing the text and taking the focus back each wait
  // for the next frame.
  await page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame += 1)
      await new Promise((done) => requestAnimationFrame(done));
  });
  await expect
    .poll(() =>
      text().evaluate((element) => {
        const { view } = (element as unknown as { editor: Editor }).editor;
        const { selection } = view.state;
        const shown = getSelection();
        // A picture or cells have no caret to compare.
        if (!("$cursor" in selection) || !view.hasFocus()) return true;
        if (!shown?.anchorNode || !shown.focusNode) return false;
        return (
          view.posAtDOM(shown.anchorNode, shown.anchorOffset) ===
            selection.anchor &&
          view.posAtDOM(shown.focusNode, shown.focusOffset) === selection.head
        );
      }),
    )
    .toBe(true);
}

/** Presses a tool wherever it is; `option` is what its ▾ lists. */
async function press(name: string, option?: { list: string; name: string }) {
  const button = bar()
    .getByRole("button", { name: option?.list ?? name, exact: true })
    .and(page.locator(":not([popover] *)"));
  if (await button.count()) {
    await button.click();
    if (!option) return;
  } else {
    await bar().getByRole("button", { name: "Insert and more tools" }).click();
    await page.getByRole("menuitem", { name: new RegExp(`^${name}`) }).click();
    if (!option) return;
  }
  await page
    .getByRole("menuitem", { name: option.name, exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(text()).toBeFocused();
}

/** Starts from this article, put in through the source code window. */
async function begin(source: string) {
  await page.goto("/admin/ui-kit/editor");
  await expect(text()).toBeVisible();
  await press("Source code");
  const area = page.getByRole("textbox", { name: "HTML" });
  await area.fill(source);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(area).toBeHidden();
  await expect(text()).toBeFocused();
  await settled();
}

/**
 * Moves the caret, and waits until the editor knows. A tool gives the focus
 * back to the text one frame later and puts its old selection back with it, so
 * that has to be over before the key; afterwards the browser reports the new
 * place a moment late, and the next key could be faster than that.
 */
async function caret(key: string) {
  await settled();
  await page.keyboard.press(key);
  await settled();
}
const all = () => caret("ControlOrMeta+a");

test("bold, italic, underline and strikethrough sit together", async () => {
  await begin("<p>Hello world</p>");
  await all();
  for (const [name, tag] of [
    ["Bold", "strong"],
    ["Italic", "em"],
    ["Underline", "u"],
    ["Strikethrough", "s"],
  ] as const) {
    await press(name);
    await stored(`<${tag}>`);
  }
});

test("text is aligned four ways, from one button and by keyboard", async () => {
  await begin("<p>Hello world</p>");
  for (const [name, side] of [
    ["Align center", "center"],
    ["Align right", "right"],
    ["Justify", "justify"],
    ["Align left", "left"],
  ] as const) {
    await press("Align", { list: "Alignment", name });
    await stored(`text-align: ${side}`);
  }
  await page.keyboard.press("ControlOrMeta+Shift+j");
  await stored("text-align: justify");
});

test("the align button aligns at once, and its arrow lists every side", async () => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, "it is in the + menu");
  await begin("<p>Hello world</p>");
  const button = bar().getByRole("button", { name: /^(Align|Justify).*Press/ });
  // Its icon is the side ticked in the list.
  const shows = async (side: string) => {
    await expect(button).toHaveAccessibleName(new RegExp(`^${side}\\.`));
    const drawing = (tool: Locator) => tool.locator("svg").first().innerHTML();
    const icon = await drawing(button);
    await bar().getByRole("button", { name: "Alignment" }).click();
    const ticked = page
      .getByRole("menuitem")
      .and(page.locator("[aria-current=true]"));
    await expect(ticked).toHaveText(new RegExp(`^${side}`));
    expect(await drawing(ticked)).toBe(icon);
    await page.keyboard.press("Escape");
  };
  await shows("Align left");
  await button.click();
  await stored("text-align: center");
  await shows("Align center");
  await button.click();
  await expect.poll(html).not.toContain("text-align: center");
  await shows("Align left");
  // A press goes to the side that was chosen last.
  await press("Align", { list: "Alignment", name: "Justify" });
  await shows("Justify");
  await button.click();
  await expect.poll(html).not.toContain("justify");
  await button.click();
  await stored("text-align: justify");
});

test("lists take their bullets and numbers, each level its own", async () => {
  await begin("<p>One</p>");
  await press("Numbered list", {
    list: "Number styles",
    name: "Small Roman numerals",
  });
  await stored('<ol style="list-style-type: lower-roman;">');
  await caret("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Two");
  await page.keyboard.press("Tab");
  await stored(/<ol[^>]*><li><p>One<\/p><ol/);
  // Only the inner list changes.
  await press("Numbered list", {
    list: "Number styles",
    name: "Bengali numbers",
  });
  await stored(/lower-roman[^>]*><li><p>One<\/p><ol[^>]*bengali/);
  await page.keyboard.press("Shift+Tab");
  await stored(/One<\/p><\/li><li><p>Two/);

  await begin("<p>One</p>");
  await press("Bulleted list", { list: "Bullet styles", name: "Square" });
  await stored('<ul style="list-style-type: square;">');
  await press("Checklist");
  await stored('data-type="taskList"');
});

test("indent moves a paragraph in, and back with Backspace", async () => {
  await begin("<p>Hello</p>");
  await press("Increase indent");
  await stored('data-indent="1"');
  await expect(text()).toBeFocused();
  await page.keyboard.press("ControlOrMeta+]");
  await stored('data-indent="2"');
  await press("Decrease indent");
  await stored('data-indent="1"');
  await caret("Home");
  await page.keyboard.press("Backspace");
  await expect.poll(html).toBe("<p>Hello</p>");
});

test("line height and reading direction go on the paragraph", async () => {
  await begin("<p>Hello</p>");
  await press("Line height", { list: "Line height", name: "1.75" });
  await stored("line-height: 1.75");
  await press("Line height", { list: "Line height", name: "Default" });
  await expect.poll(html).not.toContain("line-height");
  await press("Right to left");
  await stored('dir="rtl"');
  await press("Left to right");
  await expect.poll(html).not.toContain("dir=");
});

/** Opens the panel of a colour or of the table, from ▾ or the + menu. */
async function panel(name: string, arrow: string) {
  const inBar = bar().getByRole("button", { name: arrow, exact: true });
  if (await inBar.count()) await inBar.click();
  else await press(name);
  return page.getByRole("dialog", { name: arrow });
}

test("text and highlight take a theme colour or one of your own", async () => {
  await begin("<p>Hello</p>");
  await all();
  await (
    await panel("Text colour", "Text colours")
  )
    .getByRole("button", { name: "Blue" })
    .click();
  await stored("color: var(--ink-blue)");

  await (
    await panel("Highlight", "Highlight colours")
  )
    .getByRole("button", { name: "Yellow" })
    .click();
  await stored("background-color: var(--mark-yellow)");

  const own = await panel("Text colour", "Text colours");
  await own.getByRole("button", { name: "More colours" }).click();
  await own.getByRole("textbox", { name: "Colour value" }).fill("#101010");
  await expect(own.getByRole("status")).toContainText("dark theme");
  await own.getByRole("button", { name: "Use this colour" }).click();
  await stored("color: rgb(16, 16, 16)");
  await (
    await panel("Text colour", "Text colours")
  )
    .getByRole("button", { name: "Default colour" })
    .click();
  await expect.poll(html).not.toContain("rgb(");
});

test("a link gets its words, title and window", async () => {
  await begin("<p>Read our guide today</p>");
  await text().getByText("Read our guide today").click();
  await caret("Home");
  await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.getByRole("dialog", { name: "Add a link" });
  await dialog.getByLabel("Address").fill("javascript:alert(1)");
  await dialog.getByRole("button", { name: "Add link" }).click();
  await expect(dialog.getByText(/not a web, mail/)).toBeVisible();
  await dialog.getByLabel("Address").fill("example.com");
  await dialog.getByLabel("Text to display").fill("Here:");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await stored('<a href="https://example.com">Here:</a>Read our');

  // Again on the same link: everything is filled in.
  await caret("ArrowLeft");
  await press("Link");
  const change = page.getByRole("dialog", { name: "Change the link" });
  await expect(change.getByLabel("Address")).toHaveValue("https://example.com");
  await expect(change.getByLabel("Text to display")).toHaveValue("Here:");
  await expect(
    change.getByRole("radio", { name: "Current window" }),
  ).toBeChecked();
  await change.getByLabel(/^Title/).fill("A guide");
  await change.getByText("New window").click();
  await change.getByRole("button", { name: "Save" }).click();
  await stored('target="_blank"');
  await stored('title="A guide"');
  await press("Link");
  await change.getByRole("button", { name: "Remove" }).click();
  await expect.poll(html).toBe("<p>Here:Read our guide today</p>");
});

test("a table is drawn on a grid, and its cells are merged", async () => {
  await begin("<p></p>");
  const grid = await panel("Table", "Table size");
  await expect(
    grid.getByRole("button", { name: "1 by 1", exact: true }),
  ).toBeFocused();
  await caret("ArrowRight");
  await caret("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(text().locator("tr")).toHaveCount(2);
  await expect(text().locator("th")).toHaveCount(2);
  const cells = text().locator("th");
  await cells.nth(0).click();
  await page.keyboard.type("Head");
  await page.getByRole("button", { name: "Add row above" }).click();
  await expect(text().locator("tr")).toHaveCount(3);
  await text().locator("tr").nth(2).locator("td").nth(0).click();
  await text()
    .locator("tr")
    .nth(2)
    .locator("td")
    .nth(1)
    .click({ modifiers: ["Shift"] });
  await page.getByRole("button", { name: "Merge cells" }).click();
  await stored('colspan="2"');
});

test("a picture is changed by its link, and keeps its place", async () => {
  await begin(
    '<figure data-kind="mediaImage" data-align="left"><img src="/projects/library-management-system/desktop-1.jpg" alt="Books" width="240" height="150"><figcaption>Note</figcaption></figure><p>End</p>' +
      "<p>Room for the menu on a phone.</p>".repeat(8),
  );
  const picture = text().locator("figure img");
  await picture.click();
  const link = page.getByRole("textbox", { name: "Image link" });
  await expect(link).toHaveValue(
    "/projects/library-management-system/desktop-1.jpg",
  );
  await link.fill("/no-such-picture.jpg");
  await page.keyboard.press("Enter");
  await expect(page.getByText("There is no picture at this")).toBeVisible();
  await stored("desktop-1.jpg");
  await link.fill("/projects/library-management-system/mobile-1.jpg");
  await page.keyboard.press("Enter");
  await stored('src="/projects/library-management-system/mobile-1.jpg"');
  await stored('width="240"');
  await stored('data-align="left"');
  await stored("<figcaption>Note</figcaption>");
  // As tall as the new picture asks for, not cropped to the old shape.
  const shape = await picture.evaluate((image: HTMLImageElement) => [
    image.naturalWidth / image.naturalHeight,
    image.width / image.height,
  ]);
  expect(shape[0]).toBeCloseTo(shape[1] ?? 0, 1);
  await expect(link).toHaveValue(/mobile-1/);

  // From a field of the menu, one press on the picture selects it again.
  await page.getByRole("textbox", { name: "Caption" }).fill("New note");
  await picture.click();
  await expect(text()).toBeFocused();
  await expect(link).toBeVisible();
  await stored("<figcaption>New note</figcaption>");
});

test("clear formatting keeps the link and the heading", async () => {
  await begin(
    '<h2 style="text-align: center"><strong>Big</strong> <a href="/contact"><em>link</em></a></h2>',
  );
  await all();
  await page.keyboard.press("ControlOrMeta+\\");
  await expect
    .poll(html)
    .toBe('<h2>Big <a href="/contact">link</a></h2><p></p>');
});

test("special characters and emoji are searched and put at the cursor", async () => {
  await begin("<p>Price: </p>");
  await caret("End");
  await press("Special character");
  await page.getByRole("textbox", { name: "Search characters" }).fill("taka");
  await page.keyboard.press("Enter");
  await stored("৳");
  await press("Emoji");
  const dialog = page.getByRole("dialog", { name: "Emoji" });
  await dialog.getByRole("textbox", { name: "Search emoji" }).fill("rocket");
  await dialog.getByRole("button", { name: "rocket" }).click();
  await stored("🚀");
  await press("Emoji");
  await expect(dialog.getByRole("button", { name: "Recent" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(text()).toBeFocused();
});

test("the case of letters changes and bold stays", async () => {
  await begin("<p>hello <strong>big</strong> world</p>");
  await all();
  await press("Change case", {
    list: "Ways to change case",
    name: "Title Case",
  });
  await stored("<p>Hello <strong>Big</strong> World</p>");
  await press("Change case", {
    list: "Ways to change case",
    name: "UPPERCASE",
  });
  await stored("<p>HELLO <strong>BIG</strong> WORLD</p>");
});

test("formatting is copied from one text to the next", async () => {
  await begin("<p><strong>Bold</strong></p><p>plain</p>");
  await text().locator("strong").click();
  await press("Copy formatting");
  await expect(page.getByText("Esc cancels")).toBeVisible();
  await text()
    .getByText("plain")
    .dblclick({ position: { x: 15, y: 10 } });
  await stored("<p><strong>plain</strong></p>");
  await expect(page.getByText("Esc cancels")).toBeHidden();
});

test("words are found and replaced, all in one step to undo", async () => {
  await begin("<p>One cat, two Cats</p><p>concat <em>ca</em>t</p>");
  await page.keyboard.press("ControlOrMeta+f");
  const find = page.getByRole("search", { name: "Find and replace" });
  await find.getByRole("textbox", { name: "Find" }).fill("cat");
  await expect(find.getByRole("status")).toHaveText("1 of 4");
  await find.getByRole("button", { name: "Whole word" }).click();
  await expect(find.getByRole("status")).toHaveText("1 of 2");
  await find.getByRole("textbox", { name: "Replace with" }).fill("dog");
  await find.getByRole("button", { name: "All" }).click();
  await expect(find.getByRole("status")).toHaveText("2 replaced");
  await stored("<p>One dog, two Cats</p><p>concat <em>dog</em></p>");
  await page.keyboard.press("Escape");
  await expect(find).toBeHidden();
  await expect(text()).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await stored("<p>One cat, two Cats</p><p>concat <em>ca</em>t</p>");
});

test("the preview is what the server would store", async () => {
  await begin("<p>Hello</p>");
  await press("Preview");
  const dialog = page.getByRole("dialog", { name: "Preview" });
  await expect(dialog.getByRole("region")).toContainText("Hello");
  await dialog.getByText("Phone").click();
  await expect
    .poll(async () => (await dialog.getByRole("region").boundingBox())?.width)
    .toBeLessThanOrEqual(375);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("full screen fills the window and keeps every menu on top", async () => {
  await begin("<p>Hello</p>");
  await page.keyboard.press("ControlOrMeta+Shift+f");
  const screen = page.getByRole("dialog", { name: /full screen/ });
  const size = page.viewportSize();
  await expect
    .poll(() => screen.boundingBox())
    .toEqual({ x: 0, y: 0, width: size?.width, height: size?.height });
  await caret("End");
  await page.keyboard.type(" /call");
  await expect(page.getByRole("option", { name: "Callout" })).toBeInViewport();
  await page.getByRole("option", { name: "Callout" }).click();
  await stored('class="callout"');
  await press("Emoji");
  await expect(page.getByRole("dialog", { name: "Emoji" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(screen).toBeVisible();
  await expect(text()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(screen).toBeHidden();
  await stored("Hello");
});

test("the accessibility check finds problems and goes to them", async () => {
  await begin(
    '<h2>Start</h2><h4>Too deep</h4><p><a href="/contact">click here</a></p><p><span style="color: #ffffff">white</span></p><table><tbody><tr><td><p>a</p></td></tr></tbody></table>',
  );
  await press("Accessibility check");
  const dialog = page.getByRole("dialog", { name: "Accessibility check" });
  for (const title of [
    "Heading level skipped",
    "Link text says too little",
    "Text colour is hard to read",
    "Table without headers",
  ])
    await expect(dialog.getByText(title)).toBeVisible();
  await dialog.getByRole("button", { name: /Heading level/ }).click();
  await expect(dialog).toBeHidden();
  await expect(text()).toBeFocused();
  await page.keyboard.type("Not ");
  await stored("<h4>Not Too deep</h4>");
});

test("colours of another page are left behind when pasted", async () => {
  await begin("<p></p>");
  await text().evaluate((element) => {
    const data = new DataTransfer();
    data.setData(
      "text/html",
      '<p style="line-height: 2"><span style="color: #ff0000">Red</span> <mark style="background-color: #00ff00">marked</mark></p>',
    );
    element.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true }),
    );
  });
  await stored("<p>Red <mark>marked</mark></p>");
});

const PICTURE = "/projects/library-management-system/desktop-1.jpg";
const LINES = "<p>A line of the article.</p>".repeat(30);
const scroller = () => page.locator(".rte .rich-text");
/** Scrolls the text, so that `target` starts this far below its top edge. */
const bring = (target: Locator, below: number) =>
  target.evaluate((element, room) => {
    const box = element.closest(".rich-text");
    if (!box) return;
    const { top } = element.getBoundingClientRect();
    box.scrollTop += top - box.getBoundingClientRect().top - room;
  }, below);

/** The menu lies inside what is in view of the text: no bar and no edge cuts it. */
async function inside(menu: Locator, what: string) {
  await expect(menu, what).toBeVisible();
  await expect
    .poll(
      async () => {
        const box = await menu.boundingBox();
        const text = await scroller().boundingBox();
        const height = page.viewportSize()?.height ?? 0;
        if (!box || !text) return "no box";
        const out = {
          top: Math.max(text.y, 0) - box.y,
          bottom: box.y + box.height - Math.min(text.y + text.height, height),
          left: text.x - box.x,
          right: box.x + box.width - (text.x + text.width),
        };
        return Object.entries(out)
          .filter(([, by]) => by > 1)
          .map(([side, by]) => `${side} by ${String(Math.round(by))}`)
          .join();
      },
      { message: what },
    )
    .toBe("");
}

test("the menu of a big block stays inside the text, wherever it is scrolled", async () => {
  const menuOf = (field: Locator) =>
    field.locator('xpath=ancestor::div[contains(@class, "z-30")][1]');
  const media = (kind: string, attrs: string, inner: string) =>
    `<figure data-kind="${kind}" ${attrs}>${inner}</figure>`;
  for (const [what, block, target, field] of [
    [
      "picture",
      media(
        "mediaImage",
        "",
        `<img src="${PICTURE}" alt="Books" width="600" height="1500">`,
      ),
      "figure img",
      page.getByRole("textbox", { name: "Image link" }),
    ],
    [
      "video",
      media(
        "mediaVideo",
        "",
        '<video src="/no.mp4" width="600" height="1500"></video>',
      ),
      "figure video",
      page.getByRole("textbox", { name: "Caption" }),
    ],
    [
      "table",
      `<table><tbody>${"<tr><td><p>One</p></td><td><p>Two</p></td></tr>".repeat(40)}</tbody></table>`,
      "table",
      page.getByRole("button", { name: "Merge cells" }),
    ],
    [
      "code",
      `<pre><code class="language-javascript">${"let a = 1;\n".repeat(60)}</code></pre>`,
      "pre",
      page.getByRole("combobox", { name: "Code language" }),
    ],
  ] as const) {
    await begin(`${LINES}${block}${LINES}`);
    const element = text().locator(target).first();
    for (const [below, block] of [
      [200, "center"],
      [10, "center"],
      [-500, "center"],
      // The page is scrolled as well: only the upper part of the text shows.
      [10, "start"],
    ] as const) {
      await scroller().evaluate((node, to) => {
        if (to === "center") node.scrollIntoView({ block: to });
        else scrollTo(0, 0);
      }, block);
      await bring(element, below);
      const at = `${what} at ${String(below)}, ${block}`;
      // A press on the part of the block that is in view.
      const box = await element.boundingBox();
      const view = await scroller().boundingBox();
      if (!box || !view) throw new Error("Nothing to press.");
      const top = Math.max(box.y, view.y);
      const height = page.viewportSize()?.height ?? 0;
      const bottom = Math.min(view.y + view.height, box.y + box.height, height);
      await page.mouse.click(
        box.x + Math.min(60, box.width / 3),
        top + (bottom - top) * 0.7,
      );
      await inside(menuOf(field.first()), at);
    }
    // It goes away with its block, and comes back with it.
    await scroller().evaluate((node) => {
      node.scrollIntoView({ block: "center" });
    });
    await bring(element, 2500);
    await expect(field.first()).toBeHidden();
    await bring(element, 10);
    if (what !== "code" && what !== "table")
      await inside(menuOf(field.first()), `${what} again`);
  }
});

test("the menu of a small picture never hides it", async () => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, "no room beside it");
  // Too little text for a menu above or below the picture.
  await begin(
    `<figure data-kind="mediaImage" data-align="left"><img src="${PICTURE}" alt="Books" width="240" height="150"></figure><p>End</p>`,
  );
  const picture = text().locator("figure img");
  await picture.click();
  const menu = page
    .getByRole("textbox", { name: "Image link" })
    .locator('xpath=ancestor::div[contains(@class, "z-30")][1]');
  await inside(menu, "beside a small picture");
  const [box, over] = [await picture.boundingBox(), await menu.boundingBox()];
  expect(over?.x).toBeGreaterThan((box?.x ?? 0) + (box?.width ?? 0));
});

test("a click on a picture leaves the text where it is", async () => {
  await begin(
    `<p>Start</p><figure data-kind="mediaImage"><img src="${PICTURE}" alt="Books" width="300" height="200"></figure>${LINES}${LINES}`,
  );
  await caret("ControlOrMeta+End");
  // The cursor is at the end, and the focus somewhere else, as after a save.
  await text().evaluate((element) => {
    element.blur();
    getSelection()?.removeAllRanges();
  });
  const picture = text().locator("figure img");
  await bring(picture, 40);
  await page.waitForTimeout(300);
  const before = await scroller().evaluate((element) => element.scrollTop);
  await picture.click({ delay: 100 });
  await expect(page.getByRole("textbox", { name: "Image link" })).toBeVisible();
  await settled();
  expect(await scroller().evaluate((element) => element.scrollTop)).toBe(
    before,
  );
});

test("a long article is pasted without a jump to its end", async () => {
  await begin("<p></p>");
  const paste = (html: string) =>
    text().evaluate((element, value) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/html", value);
      element.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, html);
  const top = () => scroller().evaluate((element) => element.scrollTop);
  const pageTop = await page.evaluate(() => scrollY);
  await paste("<p>A pasted line.</p>".repeat(1500));
  await settled();
  expect(await top()).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(pageTop);
  // The cursor is at its end, and typing goes on there.
  await page.keyboard.type(" The end");
  await stored("A pasted line. The end</p>");
  expect(await top()).toBeGreaterThan(1000);
  // Something short is followed, as always.
  await paste("<p>Short</p>");
  await settled();
  await expect(text().getByText("Short")).toBeInViewport();
});

test("the toolbar, the + menu and every window pass axe", async () => {
  await begin("<p>Hello</p>");
  const check = (what: string) => expectNoSeriousA11yIssues(page, what);
  await bar().getByRole("button", { name: "Insert and more tools" }).click();
  await check("+ menu");
  await page.keyboard.press("Escape");
  for (const [tool, arrow] of [
    ["Text colour", "Text colours"],
    ["Table", "Table size"],
  ] as const) {
    await expect(await panel(tool, arrow)).toBeVisible();
    await check(tool);
    await page.keyboard.press("Escape");
  }
  for (const tool of [
    "Link",
    "Special character",
    "Emoji",
    "Source code",
    "Preview",
    "Accessibility check",
  ]) {
    await press(tool);
    const dialog = page.getByRole("dialog").filter({ visible: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".animate-spin")).toHaveCount(0);
    await check(tool);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
  await press("Find and replace");
  await check("find");
});
