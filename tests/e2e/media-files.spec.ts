import {
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  EMAIL,
  expect,
  expectAccessible,
  openUpload,
  PASSWORD,
  PNG,
  signIn,
} from "./helpers";

// Names, replacing and deleting files in the library, and what the editor and
// the two languages of a post do with them.
test.describe.configure({ timeout: 120_000 });
test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.");

/** 20 by 60 pixels. */
const TALL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABQAAAA8CAIAAADpFA0BAAAAKUlEQVR42u3LMQ0AAAgDsOlCG5bxgAdemvRtuuYssizLsizLsizL8se8LbOsek+J0voAAAAASUVORK5CYII=",
  "base64",
);

interface File {
  id: string;
  name: string;
  fileName: string;
  url: string;
  alt: string | null;
}
interface Post {
  id: string;
  body: string;
  coverUrl: string | null;
  coverAlt: string | null;
  categories: { id: string }[];
}

const dataOf = async <T>(response: {
  ok: () => boolean;
  text: () => Promise<string>;
}): Promise<T> => {
  const text = await response.text();
  expect(response.ok(), text).toBe(true);
  return (JSON.parse(text) as { data: T }).data;
};

const find = async (request: APIRequestContext, term: string) => {
  const files = await dataOf<File[]>(
    await request.get(`/api/media?limit=100&searchTerm=${term}`),
  );
  return files.sort((a, b) => a.fileName.localeCompare(b.fileName));
};
const names = (files: File[]) => files.map(({ fileName }) => fileName);

/** Sends the same picture a few times, by hand. */
async function uploadCopies(page: Page, name: string, copies: number) {
  const upload = await openUpload(page);
  const file = { name: `${name}.png`, mimeType: "image/png", buffer: PNG };
  await upload
    .locator("input[type=file]")
    .setInputFiles(Array.from({ length: copies }, () => file));
  await expect(
    upload.getByRole("table", { name: "Uploaded files" }).getByRole("row"),
  ).toHaveCount(copies + 1);
  await page.keyboard.press("Escape");
}

const createPost = async (
  request: APIRequestContext,
  data: Record<string, unknown>,
) =>
  dataOf<Post>(
    await request.post("/api/posts", {
      data: { excerpt: "Written by a test, then removed.", ...data },
    }),
  );
const getPost = async (request: APIRequestContext, id: string) =>
  dataOf<Post>(await request.get(`/api/posts/${id}`));

test("a file is renamed, replaced everywhere, and deleted with others", async ({
  page,
}, info) => {
  const { request } = page;
  const name = `clean-${info.project.name}-${Date.now().toString(36)}`;
  await signIn(page);
  await uploadCopies(page, name, 3);
  const [first, second, third] = await find(request, name);
  if (!first || !second || !third) throw new Error("Three files expected.");
  // By hand, every upload is a new file, with the next number.
  expect(names([first, second, third])).toEqual([
    `${name}-1.png`,
    `${name}-2.png`,
    `${name}.png`,
  ]);

  const posts = await Promise.all(
    (["BN", "EN"] as const).map((language) =>
      createPost(request, {
        title: `Files ${name}`,
        slug: name,
        language,
        coverUrl: third.url,
        coverAlt: `Cover ${language}`,
        body: `<p>Text</p><img src="${third.url}" alt="Mine ${language}" width="600" height="600">`,
      }),
    ),
  );
  const check = async (url: string, height: number) => {
    for (const [index, language] of ["BN", "EN"].entries()) {
      const post = await getPost(request, posts[index]?.id ?? "");
      expect(post.coverUrl).toBe(url);
      expect(post.coverAlt).toBe(`Cover ${language}`);
      expect(post.body).toContain(`src="${url}"`);
      expect(post.body).toContain(`alt="Mine ${language}"`);
      expect(post.body).toContain(`width="600" height="${String(height)}"`);
    }
  };

  // Rename it in the window that opens from the library.
  await page.goto(`/admin/media?searchTerm=${name}`);
  const list = page.getByRole("list", { name: "Files" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expectAccessible(page);
  await list.getByRole("button", { name: `Edit ${name}.png` }).click();
  const edit = page.getByRole("dialog", { name: "Edit file" });
  await edit.getByLabel(/^Name/).fill("টিমের ছবি");
  await edit.getByLabel(/^File name/).fill("ছবি");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit.getByText(/Use English letters or numbers/)).toBeVisible();
  // The name of another file: the next number is used.
  await edit.getByLabel(/^File name/).fill(`${name}-1`);
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(`Saved as ${name}-3.png.`)).toBeVisible();
  await expect(edit).toBeHidden();
  await expect(list.getByRole("link", { name: "টিমের ছবি" })).toBeVisible();
  const [renamed] = await find(request, `${name}-3`);
  expect(renamed).toMatchObject({ id: third.id, name: "টিমের ছবি" });
  await check(renamed?.url ?? "", 600);
  // The library's name finds it as well, and the old link leads to it.
  const found = await find(request, encodeURIComponent("টিমের ছবি"));
  expect(found.map(({ id }) => id)).toContain(third.id);
  const old = await request.get(third.url, { maxRedirects: 0 });
  expect(old.status()).toBe(308);
  expect(old.headers().location).toBe(renamed?.url);

  // Replace the picture from the file's own page: choose, confirm, done.
  await page.goto(`/admin/media/${third.id}`);
  await page.getByRole("main").locator("input[type=file]").setInputFiles({
    name: "another.png",
    mimeType: "image/png",
    buffer: TALL_PNG,
  });
  const replace = page.getByRole("dialog", { name: "Replace this image?" });
  await expect(replace).toContainText("takes its place in 2 places");
  await expectAccessible(page);
  // Nothing happens before the confirmation.
  expect((await find(request, `${name}-3`))[0]?.url).toBe(renamed?.url);
  await replace.getByRole("button", { name: "Replace image" }).click();
  await expect(page.getByText("Image replaced.")).toBeVisible();
  await expect(replace).toBeHidden();
  await expect(page.getByText("20 × 60 px")).toBeVisible();
  await expect(page.getByLabel(/^File name/)).toHaveValue(`${name}-4`);
  const [replaced] = await find(request, `${name}-4`);
  expect(replaced).toMatchObject({ id: third.id, name: "টিমের ছবি" });
  await check(replaced?.url ?? "", 1800);
  expect((await request.get(replaced?.url ?? "")).status()).toBe(200);
  for (const url of [third.url, renamed?.url ?? ""])
    expect(
      (await request.get(url, { maxRedirects: 0 })).headers().location,
    ).toBe(replaced?.url);

  // A form that was open meanwhile still sends the old link.
  await dataOf(
    await request.patch(`/api/posts/${posts[1]?.id ?? ""}`, {
      data: {
        title: `Files ${name}`,
        slug: name,
        language: "EN",
        excerpt: "Written by a test, then removed.",
        coverUrl: third.url,
        coverAlt: "Cover EN",
        body: `<p>Text</p><img src="${third.url}" alt="Mine EN" width="600" height="1800">`,
      },
    }),
  );
  await check(replaced?.url ?? "", 1800);

  // Delete them together: the one the posts show stays.
  await page.goto(`/admin/media?searchTerm=${name}`);
  const top = async () => (await list.boundingBox())?.y;
  await expect(list.getByRole("listitem")).toHaveCount(3);
  const before = await top();
  await page.getByRole("checkbox", { name: /^Select all/ }).check();
  await expect(page.getByRole("toolbar")).toContainText(/3 (files )?selected/);
  // The bar comes into the row that is there, so no card moves.
  expect(await top()).toBe(before);
  await expectAccessible(page);
  await page
    .getByRole("toolbar", { name: /selected/ })
    .getByRole("button", { name: "Delete" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete 3 files?" })
    .getByRole("button", { name: "Delete 3 files" })
    .click();
  const kept = page.getByRole("dialog", { name: "1 file not deleted" });
  await expect(kept).toContainText("টিমের ছবি");
  await expect(kept).toContainText(`Still used in “Files ${name}”`);
  await expectAccessible(page);
  await kept.getByRole("button", { name: "OK" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);

  for (const { id } of posts)
    expect((await request.delete(`/api/posts/${id}`)).ok()).toBe(true);
  await list.getByRole("button", { name: `Delete ${name}-4.png` }).click();
  await page
    .getByRole("dialog", { name: "Delete this file?" })
    .getByRole("button", { name: "Delete file" })
    .click();
  await expect(
    page.getByRole("heading", { name: "No files match" }),
  ).toBeVisible();
  expect((await request.get(third.url)).status()).toBe(404);

  // The deleted names wait, so no cached copy shows up under them.
  await uploadCopies(page, name, 1);
  const [again] = await find(request, name);
  expect(again?.fileName).toBe(`${name}-5.png`);
  await request.delete(`/api/media/${again?.id ?? ""}`);
});

test("the library shows only the files that nothing uses", async ({
  page,
}, info) => {
  const { request } = page;
  const name = `unused-${info.project.name}-${Date.now().toString(36)}`;
  const using = (usage: "USED" | "UNUSED") =>
    find(request, `${name}&usage=${usage}`);
  await signIn(page);
  await uploadCopies(page, name, 4);
  // .png is unused; -1 to -3 are used by drafts, which count too.
  const [cover, inText, shot] = await find(request, name);
  if (!cover || !inText || !shot) throw new Error("Files expected.");
  expect(await using("UNUSED")).toHaveLength(4);
  expect(await using("USED")).toHaveLength(0);

  const post = await createPost(request, {
    title: `Unused ${name}`,
    slug: name,
    language: "BN",
    coverUrl: cover.url,
    coverAlt: "Cover",
    body: `<p>Text</p><img src="${inText.url}" alt="In the text">`,
  });
  const [category] = await dataOf<{ id: string }[]>(
    await request.get("/api/project-categories"),
  );
  const project = await dataOf<{ id: string }>(
    await request.post("/api/projects", {
      data: {
        title: `Unused ${name}`,
        slug: name,
        tagline: "Written by a test, then removed.",
        summary: "Written by a test, then removed again.",
        context: "personal",
        contribution: "owner",
        role: "Developer",
        year: "2026",
        stack: ["nextjs"],
        problem: "Written by a test.",
        approach: "One",
        outcomes: "One",
        categoryIds: [category?.id],
        media: [{ src: shot.url, alt: "A screenshot", device: "desktop" }],
      },
    }),
  );
  expect(names(await using("USED"))).toEqual(names([cover, inText, shot]));
  expect(names(await using("UNUSED"))).toEqual([`${name}.png`]);

  // A renamed file is still in use: everything that shows it was changed too.
  await dataOf(
    await request.patch(`/api/media/${inText.id}`, {
      data: { name: inText.name, fileName: `${name}-moved` },
    }),
  );
  expect(names(await using("UNUSED"))).toEqual([`${name}.png`]);

  // Filter, select all, delete.
  await page.goto(`/admin/media?searchTerm=${name}`);
  const list = page.getByRole("list", { name: "Files" });
  await expect(list.getByRole("listitem")).toHaveCount(4);
  await page.getByLabel("Filter by use").selectOption({ label: "Not used" });
  await expect(page).toHaveURL(/usage=UNUSED/);
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText(/^\d+ files? not used, /)).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("checkbox", { name: /^Select all/ }).check();
  await page
    .getByRole("toolbar", { name: /selected/ })
    .getByRole("button", { name: "Delete" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete 1 file?" })
    .getByRole("button", { name: "Delete 1 file" })
    .click();
  await expect(
    page.getByRole("heading", { name: "No files match" }),
  ).toBeVisible();
  await page.getByLabel("Filter by use").selectOption({ label: "In use" });
  await expect(list.getByRole("listitem")).toHaveCount(3);

  // Whatever lets go of a file puts it back on the list.
  for (const path of [`posts/${post.id}`, `projects/${project.id}`])
    expect((await request.delete(`/api/${path}`)).ok()).toBe(true);
  const left = await using("UNUSED");
  expect(left).toHaveLength(3);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "No files match" }),
  ).toBeVisible();
  for (const { id } of left)
    expect((await request.delete(`/api/media/${id}`)).ok()).toBe(true);
});

/** Pastes HTML into an editor, as text copied from a page. */
const paste = (editor: Locator, html: string) =>
  editor.evaluate((node, value) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", value);
    clipboardData.setData("text/plain", "text");
    node.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, html);

const loaded = (picture: Locator) =>
  expect
    .poll(() => picture.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThan(0);

test("a pasted picture stays in the browser until the post is saved", async ({
  page,
}, info) => {
  const { request } = page;
  const name = `wait-${info.project.name}-${Date.now().toString(36)}`;
  const html = `<p>Words</p><img src="data:image/png;base64,${PNG.toString("base64")}" alt="A dot" data-name="${name}.png">`;
  await signIn(page);
  const open = async () => {
    await page.goto("/admin/blogs/new");
    await page.getByRole("tab", { name: "English" }).click();
    const form = page.getByRole("form", { name: "English post" });
    const editor = form.getByRole("textbox", { name: "Post", exact: true });
    await editor.click();
    await paste(editor, html);
    const picture = editor.getByRole("img", { name: "A dot" });
    await expect(picture).toHaveAttribute("src", /^blob:/);
    await loaded(picture);
    return { form, picture };
  };

  // It opens in another tab, and no longer does once this page is gone.
  const first = await open();
  const address = (await first.picture.getAttribute("src")) ?? "";
  const opens = async () => {
    const popup = page.waitForEvent("popup");
    await page.evaluate((url) => void window.open(url), address);
    const tab = await popup;
    await tab.waitForLoadState();
    const shown = await tab.locator("img").count();
    await tab.close();
    return shown;
  };
  expect(await opens()).toBe(1);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.reload();
  expect(await opens()).toBe(0);
  expect(await find(request, name)).toEqual([]);

  const { form, picture } = await open();
  // On a phone it is in the menu.
  const preview = form.getByRole("button", { name: "Preview", exact: true });
  if (await preview.isVisible()) await preview.click();
  else {
    await form.getByRole("button", { name: "Insert and more tools" }).click();
    await page.getByRole("menuitem", { name: /^Preview/ }).click();
  }
  await loaded(
    page
      .getByRole("region", { name: "Preview of the post" })
      .getByRole("img", { name: "A dot" }),
  );
  await page.keyboard.press("Escape");
  // The closed window gives the focus back to the text a moment later.
  await expect(
    form.getByRole("textbox", { name: "Post", exact: true }),
  ).toBeFocused();

  // One that can't be sent stops the save, and nothing is lost.
  await form.getByLabel(/^Title/).fill(name);
  await form.getByLabel(/^Slug/).fill(name);
  await form.getByLabel(/^Summary/).fill("Written by a test, then removed.");
  await page.route("**/api/media/upload/**", (route) => route.abort());
  const save = page.getByRole("button", { name: "Create English post" });
  await save.click();
  await expect(form.getByRole("alert").first()).toContainText(
    "could not be added, so nothing was saved",
  );
  await expect(picture).toHaveAttribute("src", /^blob:/);
  await page.unroute("**/api/media/upload/**");
  await save.click();
  await expect(page.getByText("English post created.")).toBeVisible();

  const files = await find(request, name);
  expect(names(files)).toEqual([`${name}.png`]);
  const [post] = await dataOf<Post[]>(
    await request.get(`/api/posts?searchTerm=${name}`),
  );
  expect(post?.body).toContain(files[0]?.url);
  expect(post?.body).not.toContain("blob:");
  // An address of a browser tab never gets into a post.
  const refused = await request.patch(`/api/posts/${post?.id ?? ""}`, {
    data: {
      title: name,
      slug: name,
      language: "EN",
      excerpt: "Written by a test, then removed.",
      body: `<img src="${address}" alt="">`,
    },
  });
  expect(await refused.text()).toContain("was not uploaded");
  await request.delete(`/api/posts/${post?.id ?? ""}`);
  for (const { id } of files) await request.delete(`/api/media/${id}`);
});

test("each pasted picture is a new file, and languages share categories", async ({
  page,
}, info) => {
  const { request } = page;
  const stamp = `${info.project.name}-${Date.now().toString(36)}`;
  const slug = `paste-${stamp}`;
  await signIn(page);
  const category = await dataOf<{ id: string }>(
    await request.post("/api/blog-categories", {
      data: { name: `Shared ${stamp}`, slug: `shared-${stamp}` },
    }),
  );

  const bytes = PNG.toString("base64");
  const picture = (alt: string) =>
    `<p>${alt}</p><img src="data:image/png;base64,${bytes}" alt="${alt}" data-name="${slug}.png">`;
  const write = async (language: "Bengali" | "English", alt: string) => {
    const form = page.getByRole("form", { name: `${language} post` });
    await form.getByLabel(/^Title/).fill(`Paste ${stamp}`);
    await form.getByLabel(/^Slug/).fill(slug);
    await form.getByLabel(/^Summary/).fill("Written by a test, then removed.");
    const editor = form.getByRole("textbox", { name: "Post", exact: true });
    await editor.click();
    // Twice in one go: still two files.
    await paste(editor, picture(alt) + picture(alt));
    await expect(editor.getByRole("img", { name: alt })).toHaveCount(2);
  };

  await page.goto("/admin/blogs/new");
  await write("Bengali", "বাংলা বর্ণনা");
  await page.getByRole("tab", { name: "English" }).click();
  await write("English", "English words");
  // Chosen in one form, it is chosen in both.
  const english = page.getByRole("form", { name: "English post" });
  const search = english.getByRole("combobox", { name: /^Blog categories/ });
  await search.fill(`Shared ${stamp}`);
  await page.getByRole("option", { name: `Shared ${stamp}` }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Create English post" }).click();
  await expect(page.getByText("English post created.")).toBeVisible();
  await page.locator("[role=tab][aria-selected=false]").first().click();
  await expect(
    page
      .getByRole("form", { name: "Bengali post" })
      .getByRole("button", { name: `Remove Shared ${stamp}` }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create Bengali post" }).click();
  await expect(page.getByText("Bengali post created.")).toBeVisible();

  const files = await find(request, slug);
  expect(names(files)).toEqual(
    ["-1", "-2", "-3", ""].map((end) => `${slug}${end}.png`),
  );
  const saved = await dataOf<(Post & { language: string })[]>(
    await request.get(`/api/posts?searchTerm=${slug}`),
  );
  expect(saved).toHaveLength(2);
  for (const post of saved) {
    expect(files.filter(({ url }) => post.body.includes(url))).toHaveLength(2);
    // Each language describes the picture in its own words.
    expect(post.body).toContain(
      post.language === "BN" ? "বাংলা বর্ণনা" : "English words",
    );
    expect(post.categories.map(({ id }) => id)).toEqual([category.id]);
  }

  // Taken away in Bengali, it is gone from English too.
  await page.reload();
  await page
    .getByRole("button", { name: `Remove Shared ${stamp}` })
    .first()
    .click();
  await page
    .getByRole("button", { name: /^Save (Bengali|English) post/ })
    .click();
  await expect(page.getByText(/post saved\./)).toBeVisible();
  for (const { id } of saved)
    expect((await getPost(request, id)).categories).toEqual([]);

  for (const { id } of saved) await request.delete(`/api/posts/${id}`);
  for (const { id } of files) await request.delete(`/api/media/${id}`);
  await request.delete(`/api/blog-categories/${category.id}`);
});

test("a cover's alt text is the post's own", async ({ page }, info) => {
  const { request } = page;
  const name = `cover-${info.project.name}-${Date.now().toString(36)}`;
  await signIn(page);
  await uploadCopies(page, name, 1);
  const [file] = await find(request, name);
  if (!file) throw new Error("One file expected.");
  await dataOf(
    await request.patch(`/api/media/${file.id}`, {
      data: { name: file.name, alt: "From the library" },
    }),
  );
  await page.goto("/admin/blogs/new");
  await page.getByLabel(/^Title/).fill(`Cover ${name}`);
  await page.getByLabel(/^Slug/).fill(name);
  await page.getByLabel(/^Summary/).fill("Written by a test, then removed.");
  await page.getByRole("textbox", { name: "Post", exact: true }).fill("Text");
  await page.getByRole("button", { name: /^Choose cover image/ }).click();
  const picker = page.getByRole("dialog", { name: "Choose an image" });
  await picker.getByRole("searchbox").fill(name);
  await picker.getByRole("button", { name, exact: true }).dblclick();
  const alt = page.getByLabel(/^Alt text/);
  await expect(alt).toHaveValue("From the library");
  await alt.fill("Only for this post");
  await page.getByRole("button", { name: "Create Bengali post" }).click();
  await expect(page.getByText("Bengali post created.")).toBeVisible();
  const [post] = await dataOf<Post[]>(
    await request.get(`/api/posts?searchTerm=${name}`),
  );
  expect(post?.coverAlt).toBe("Only for this post");
  expect((await find(request, name))[0]?.alt).toBe("From the library");
  await request.delete(`/api/posts/${post?.id ?? ""}`);
  await request.delete(`/api/media/${file.id}`);
});

test("a picture in a post is changed for one from the library", async ({
  page,
}, info) => {
  const { request } = page;
  const name = `swap-${info.project.name}-${Date.now().toString(36)}`;
  await signIn(page);
  await uploadCopies(page, name, 1);
  const [file] = await find(request, name);
  if (!file) throw new Error("One file expected.");
  await dataOf(
    await request.patch(`/api/media/${file.id}`, {
      data: { name: file.name, alt: "From the library" },
    }),
  );
  const { id } = await createPost(request, {
    title: `Swap ${name}`,
    slug: name,
    language: "EN",
    body: '<figure data-kind="mediaImage" data-align="right"><img src="/projects/library-management-system/desktop-1.jpg" alt="Old words" width="240" height="150"><figcaption>Note</figcaption></figure><p>Text</p>',
  });
  await page.goto(`/admin/blogs/${id}`);
  const editor = page.getByRole("textbox", { name: "Post", exact: true });
  await editor.locator("figure img").click();
  await page.getByRole("button", { name: "Choose from media library" }).click();
  const picker = page.getByRole("dialog", { name: "Choose an image" });
  await picker.getByRole("searchbox").fill(name);
  await picker.getByRole("button", { name, exact: true }).dblclick();
  await expect(page.getByRole("textbox", { name: "Image link" })).toHaveValue(
    file.url,
  );
  await page.getByRole("button", { name: "Save English post" }).click();
  await expect(page.getByText(/post saved\./)).toBeVisible();
  const { body } = await getPost(request, id);
  expect(body).toContain(`src="${file.url}"`);
  expect(body).toContain('alt="From the library"');
  expect(body).toContain('data-align="right"');
  expect(body).toContain('width="240"');
  expect(body).toContain("<figcaption>Note</figcaption>");
  expect(body).not.toContain("desktop-1.jpg");
  await request.delete(`/api/posts/${id}`);
  await request.delete(`/api/media/${file.id}`);
});

test("a picture copied to the other language is uploaded once", async ({
  page,
}, info) => {
  const { request } = page;
  const name = `copied-${info.project.name}-${Date.now().toString(36)}`;
  await signIn(page);
  await page.goto("/admin/blogs/new");
  const formOf = (language: string) =>
    page.getByRole("form", { name: `${language} post` });
  const fill = async (language: string) => {
    const form = formOf(language);
    await form.getByLabel(/^Title/).fill(name);
    await form.getByLabel(/^Slug/).fill(name);
    await form.getByLabel(/^Summary/).fill("Written by a test, then removed.");
    return form.getByRole("textbox", { name: "Post", exact: true });
  };

  const bengali = await fill("Bengali");
  await bengali.click();
  await paste(
    bengali,
    `<p>Words</p><img src="data:image/png;base64,${PNG.toString("base64")}" alt="A dot" data-name="${name}.png"><p>End</p>`,
  );
  await loaded(bengali.getByRole("img", { name: "A dot" }));
  await bengali.focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+c");
  await page.getByRole("tab", { name: "English" }).click();
  const english = await fill("English");
  await english.click();
  await page.keyboard.press("ControlOrMeta+v");
  await loaded(english.getByRole("img", { name: "A dot" }));

  await page.locator("[role=tab][aria-selected=false]").first().click();
  await page.getByRole("button", { name: "Create Bengali post" }).click();
  await expect(page.getByText("Bengali post created.")).toBeVisible();
  await page.getByRole("tab", { name: "English" }).click();
  await page.getByRole("button", { name: "Create English post" }).click();
  await expect(page.getByText("English post created.")).toBeVisible();

  const files = await find(request, name);
  const posts = await dataOf<Post[]>(
    await request.get(`/api/posts?searchTerm=${name}`),
  );
  expect(names(files)).toEqual([`${name}.png`]);
  expect(posts).toHaveLength(2);
  for (const { body } of posts) expect(body).toContain(files[0]?.url);
  for (const { id } of posts) await request.delete(`/api/posts/${id}`);
  for (const { id } of files) await request.delete(`/api/media/${id}`);
});

/** One second of silence, or a WebM file cut off after its header: enough to be recognised. */
const wav = () => {
  const data = 8000;
  const file = Buffer.alloc(44 + data, 128);
  file.write("RIFF", 0);
  file.writeUInt32LE(36 + data, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(8000, 24);
  file.writeUInt32LE(8000, 28);
  file.writeUInt16LE(1, 32);
  file.writeUInt16LE(8, 34);
  file.write("data", 36);
  file.writeUInt32LE(data, 40);
  return file;
};
const WEBM = Buffer.from(
  "1a45dfa39f4286810142f7810142f2810442f381084282847765626d",
  "hex",
);

test("pictures, videos and sounds come from the device, the library or an address", async ({
  page,
}, info) => {
  const { request } = page;
  const name = `device-${info.project.name}-${Date.now().toString(36)}`;
  await signIn(page);
  await page.goto("/admin/blogs/new");
  await page.getByRole("tab", { name: "English" }).click();
  const form = page.getByRole("form", { name: "English post" });
  const editor = form.getByRole("textbox", { name: "Post", exact: true });
  const bar = form.getByRole("toolbar");
  await editor.click();

  /** One choice behind the arrow, which a narrow bar keeps in the `+` menu. */
  const choose = async (kind: string, choice: string) => {
    const arrow = bar.getByRole("button", {
      name: new RegExp(`^More ways to add .*${kind}$`),
    });
    if (await arrow.isVisible()) await arrow.click();
    else {
      await bar.getByRole("button", { name: "Insert and more tools" }).click();
      await page
        .getByRole("menuitem", { name: new RegExp(`^${kind}$`, "i") })
        .click();
    }
    await page
      .getByRole("menuitem", { name: choice })
      .filter({ visible: true })
      .click();
  };
  const upload = async (
    kind: string,
    file: { name: string; mimeType: string; buffer: Buffer },
  ) => {
    const window = page.waitForEvent("filechooser");
    await choose(kind, "Upload from device");
    await (await window).setFiles([file]);
  };

  await upload("image", {
    name: `${name}.png`,
    mimeType: "image/png",
    buffer: PNG,
  });
  await upload("video", {
    name: `${name}.webm`,
    mimeType: "video/webm",
    buffer: WEBM,
  });
  await upload("audio", {
    name: `${name}.wav`,
    mimeType: "audio/wav",
    buffer: wav(),
  });
  for (const tag of ["img", "video", "audio"])
    await expect(editor.locator(`figure ${tag}`)).toHaveAttribute(
      "src",
      /^blob:/,
    );
  expect(await find(request, name)).toEqual([]);
  // Refused at once, not when the post is saved.
  await upload("audio", {
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: PNG,
  });
  await expect(
    page.getByText("notes.txt: This file type isn't allowed."),
  ).toBeVisible();
  await expect(editor.locator("figure")).toHaveCount(3);

  await choose("audio", "Insert from URL");
  await expect(
    page.getByRole("dialog", { name: "Audio from URL" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  // The window lies in the form and has a Title of its own until it is gone.
  await expect(form.getByLabel(/^Title/)).toHaveCount(1);

  await form.getByLabel(/^Title/).fill(name);
  await form.getByLabel(/^Slug/).fill(name);
  await form.getByLabel(/^Summary/).fill("Written by a test, then removed.");
  await page.getByRole("button", { name: "Create English post" }).click();
  await expect(page.getByText("English post created.")).toBeVisible();
  const files = await find(request, name);
  expect(files).toHaveLength(3);
  const [post] = await dataOf<Post[]>(
    await request.get(`/api/posts?searchTerm=${name}`),
  );
  for (const { url } of files) expect(post?.body).toContain(`src="${url}"`);

  // The saved sound is read back, and another comes from the library.
  await expect(editor.locator("figure audio")).toHaveCount(1);
  await editor.focus();
  await choose("audio", "Choose from media library");
  const picker = page.getByRole("dialog", { name: "Choose an audio" });
  await picker.getByRole("button", { name }).first().dblclick();
  await expect(editor.locator("figure audio")).toHaveCount(2);

  await request.delete(`/api/posts/${post?.id ?? ""}`);
  for (const { id } of files) await request.delete(`/api/media/${id}`);
});
