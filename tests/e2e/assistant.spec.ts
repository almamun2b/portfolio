import {
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { env } from "../../src/env-node";
import { ASSISTANT_ENV } from "./assistant-server";
import {
  EMAIL,
  PASSWORD,
  adminSession,
  expect,
  expectAccessible,
  signIn,
} from "./helpers";

// Turns the assistant on for everybody, so it runs after the other tests
// (playwright.config.ts). The model behind it is tests/e2e/fake-models.ts.
test.describe.configure({ mode: "serial", timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");
test.skip(Boolean(env.E2E_BASE_URL), "needs the stand-in for the model");

// Six questions a minute per visitor: each run is another visitor.
const part = () => String(Math.floor(Math.random() * 250) + 1);
const newVisitor = () => ({
  "x-forwarded-for": `10.${part()}.${part()}.${part()}`,
});
test.use({ extraHTTPHeaders: newVisitor() });

let admin: APIRequestContext;
let before: boolean | null = null;

const turn = async (enabled: boolean) => {
  const saved = await admin.put("/api/settings/assistant", {
    data: { assistantEnabled: enabled },
  });
  expect(saved.status()).toBe(200);
};

/** Opens the window; a press before the page is ready is tried again. */
async function openChat(page: Page): Promise<Locator> {
  await page.goto("/contact");
  const chat = page.getByRole("dialog", { name: "Ask about my work" });
  await expect(async () => {
    await page
      .getByRole("button", { name: "Ask my portfolio assistant" })
      .click();
    await expect(chat).toBeVisible({ timeout: 1000 });
  }).toPass();
  return chat;
}

const ask = async (chat: Locator, question: string) => {
  const input = chat.getByRole("textbox", { name: "Your question" });
  await input.fill(question);
  await input.press("Enter");
};

const openModels = async (page: Page): Promise<Locator> => {
  await page.goto("/admin/settings");
  await page.getByRole("tab", { name: "AI models" }).click();
  return page.getByRole("tabpanel", { name: "AI models" });
};

/** Keys have no route in /api, so the tests save theirs as the owner does. */
const saveKey = async (page: Page, company: string, key: string) => {
  const row = page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: company }),
  });
  await row.getByRole("button", { name: /^(Add|Replace) key/ }).click();
  const dialog = page.getByRole("dialog", { name: `Key for ${company}` });
  await dialog.getByLabel("API key").fill(key);
  await dialog.getByRole("button", { name: "Save key" }).click();
  await expect(dialog).toBeHidden();
  await expect(row.getByText(`ends in ${key.slice(-4)}`)).toBeVisible();
};

const deleteKey = async (page: Page, company: string) => {
  await page
    .getByRole("button", { name: `Delete the key for ${company}` })
    .click();
  await page.getByRole("button", { name: "Delete key", exact: true }).click();
  await expect(
    page.getByText(`The key for ${company} is deleted.`),
  ).toBeVisible();
};

/** Takes a model off the list, if an earlier run left it there. */
const removeModel = async (page: Page, company: string, model: string) => {
  const group = page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: company }) });
  // Also found while the company is folded up.
  const row = group.getByText(model, { exact: true });
  if ((await row.count()) === 0) return;
  if ((await group.getAttribute("open")) === null)
    await group.locator("summary").click();
  await group.getByRole("button", { name: `Remove ${model}` }).click();
  await page.getByRole("button", { name: "Remove model" }).click();
  await expect(page.getByText(`${model} is off your list.`)).toBeVisible();
  await expect(row).toHaveCount(0);
};

const chooseModel = async (page: Page, field: string, model: string) => {
  await page
    .getByRole("combobox", { name: new RegExp(`^${field}( \\(required\\))?$`) })
    .click();
  await page
    .getByRole("combobox", { name: `Search ${field}`, exact: true })
    .fill(model);
  await page.getByRole("option", { name: model }).first().click();
};

test.beforeAll(async ({ browser, playwright }, info) => {
  test.skip(info.project.name !== "order-desktop", "there is one switch");
  const context = await browser.newContext({
    baseURL: info.project.use.baseURL,
    storageState: await adminSession(),
  });
  const page = await context.newPage();
  await openModels(page);
  await saveKey(page, "Google Gemini", "e2e-google-key-0001");
  await context.close();
  admin = await playwright.request.newContext({
    baseURL: info.project.use.baseURL,
    storageState: await adminSession(),
  });
  const settings = (await (await admin.get("/api/settings")).json()) as {
    data: { assistantEnabled: boolean };
  };
  before = settings.data.assistantEnabled;
  await turn(true);
  const indexed = await admin.get("/api/cron/assistant", {
    headers: { Authorization: `Bearer ${ASSISTANT_ENV.CRON_SECRET}` },
  });
  expect(indexed.status()).toBe(200);
});

test.afterAll(async () => {
  if (before === null) return;
  await turn(before);
  await admin.dispose();
});

test("answers from the site, with a link to the page it used", async ({
  page,
}) => {
  const chat = await openChat(page);
  await expect(chat.getByText(/I'm an AI/)).toBeVisible();
  await ask(chat, "Tell me about the Collaborative Team Hub");
  const source = chat
    .getByRole("list", { name: "Sources" })
    .getByRole("link")
    .first();
  await expect(source).toBeVisible();
  await expectAccessible(page);

  await chat.getByRole("button", { name: "Helpful", exact: true }).click();
  await expect(
    chat.getByRole("button", { name: "Helpful", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  // The conversation is there again after a reload, with the thumb.
  await expect
    .poll(async () => {
      const state = await page.request.get("/api/chat");
      return ((await state.json()) as { data: { turns: { rating: number }[] } })
        .data.turns[0]?.rating;
    })
    .toBe(1);
  const again = await openChat(page);
  await expect(
    again.getByText("Tell me about the Collaborative Team Hub"),
  ).toBeVisible();
  await expect(
    again.getByRole("button", { name: "Helpful", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  // A source opens its page and the window makes room for it.
  await source.click();
  await expect(again).toBeHidden();
  await expect(page).not.toHaveURL(/\/contact$/);

  const third = await openChat(page);
  await third.getByRole("button", { name: "Delete this conversation" }).click();
  await page
    .getByRole("dialog", { name: "Delete this conversation?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(
    third.getByText("Tell me about the Collaborative Team Hub"),
  ).toBeHidden();
  await expect(third.getByRole("list", { name: /Suggested/ })).toBeVisible();
});

test("a question the site can't answer becomes a message the visitor sends", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 700 });
  const chat = await openChat(page);
  await ask(chat, "What salary do you expect?");
  await chat.getByRole("button", { name: "Send this as a message" }).click();
  await expect(chat.getByLabel("Subject")).toHaveValue("Salary");
  await expect(chat.getByLabel("Message")).toHaveValue(
    "What salary do you expect?",
  );
  await expectAccessible(page);
  await chat.getByRole("button", { name: "Back to the chat" }).click();
  await expect(chat.getByText("doesn't mention a salary")).toBeVisible();
});

test("an answer can be stopped, and a failure can be tried again", async ({
  page,
}) => {
  const chat = await openChat(page);
  await ask(chat, "Please go slow");
  await expect(chat.getByText(/word3/)).toBeVisible();
  await chat.getByRole("button", { name: "Stop" }).click();
  await expect(chat.getByRole("button", { name: "Send" })).toBeVisible();
  await expect(chat.getByText(/word59/)).toBeHidden();

  await ask(chat, "Now break");
  await expect(chat.getByRole("alert")).toContainText("Something went wrong");
  await expect(
    chat.getByRole("alert").getByRole("link", { name: "WhatsApp" }),
  ).toBeVisible();
  await expect(chat.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("an admin sees what was asked, and brings the knowledge up to date", async ({
  page,
}) => {
  const chat = await openChat(page);
  const question = `What about Travel Buddy ${Date.now().toString(36)}?`;
  await ask(chat, question);
  await expect(chat.getByRole("list", { name: "Sources" })).toBeVisible();

  await signIn(page);
  await page.goto(
    `/admin/assistant?searchTerm=${encodeURIComponent(question)}`,
  );
  const list = page.getByRole("table", { name: "Questions" });
  await expect(list.getByText("Answered")).toBeVisible();
  await expectAccessible(page);
  await page.setViewportSize({ width: 375, height: 700 });
  await expectAccessible(page);
  await page.getByRole("link", { name: question, exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Conversation" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: question })).toBeVisible();
  await page.getByText("Details").last().click();
  await expect(page.getByText("1200 in, 40 out")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete conversation" }).click();
  await expect(page).toHaveURL(/\/admin\/assistant$/);
  await expect(page.getByRole("link", { name: question })).toHaveCount(0);

  await page.goto("/admin/settings");
  await page.getByRole("tab", { name: "Assistant" }).click();
  const panel = page.getByRole("tabpanel", { name: "Assistant" });
  await expect(panel.getByText("By meaning and by words.")).toBeVisible();
  await panel.getByRole("button", { name: "Update knowledge" }).click();
  await expect(
    page.getByText(/The knowledge is up to date: all \d+ documents/),
  ).toBeVisible();
  await expect(panel.getByText("Up to date", { exact: true })).toBeVisible();
  await expectAccessible(page);
});

test("the knowledge says how far it is, and goes on after the quota", async ({
  page,
}) => {
  await signIn(page);
  await openModels(page);
  await saveKey(page, "Google Gemini", "e2e-no-quota-0005");
  const slug = `e2e-knowledge-${Date.now().toString(36)}`;
  const created = await admin.post("/api/posts", {
    data: {
      title: "Lamps",
      slug,
      excerpt: "About lamps.",
      body: "<h2>Oil</h2><p>Oil lamps smell.</p>",
      status: "PUBLISHED",
    },
  });
  expect(created.status()).toBe(201);
  const { data } = (await created.json()) as { data: { id: string } };
  try {
    await page.goto("/admin/settings");
    await page.getByRole("tab", { name: "Assistant" }).click();
    const panel = page.getByRole("tabpanel", { name: "Assistant" });
    // The post, and the list of all posts.
    await expect(panel.getByText(/\d documents? to update/)).toBeVisible();
    const update = panel.getByRole("button", { name: "Update knowledge" });
    await update.click();
    await expect(
      panel.getByText(/Today's free quota at Google is used up/),
    ).toBeVisible();
    // Nothing is broken, so nothing is red.
    await expect(panel.getByRole("alert")).toHaveCount(0);
    await expect(
      panel.getByRole("progressbar", { name: "Knowledge that is ready" }),
    ).not.toHaveAttribute("aria-valuenow", "100");
    await expectAccessible(page);

    await openModels(page);
    await saveKey(page, "Google Gemini", "e2e-google-key-0001");
    await page.getByRole("tab", { name: "Assistant" }).click();
    // Saving the key may have started one already; this one then waits for it.
    await update.click();
    await expect(panel.getByText("Up to date", { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await expect(panel.getByText(/free quota/)).toHaveCount(0);
  } finally {
    await openModels(page);
    await saveKey(page, "Google Gemini", "e2e-google-key-0001");
    await admin.delete(`/api/posts/${data.id}`);
  }
});

test("the owner chooses the model, tests it, and a backup steps in", async ({
  page,
}) => {
  await signIn(page);
  const panel = await openModels(page);
  await expectAccessible(page);

  // A run that failed half-way leaves its key.
  if (await panel.getByText(/Key saved, ends in 000[2-4]/).count())
    await deleteKey(page, "OpenAI (ChatGPT)");

  // Without a key a model can be chosen, but not tried.
  await chooseModel(page, "Main model", "GPT-6 Luna");
  await expect(panel.getByText(/Save a key for OpenAI/)).toBeVisible();
  const tryIt = panel.getByRole("button", { name: "Test the main model" });
  await expect(tryIt).toBeDisabled();

  await saveKey(page, "OpenAI (ChatGPT)", "a-wrong-key-0002");
  await tryIt.click();
  await expect(panel.getByText(/doesn't accept the key/)).toBeVisible();
  await saveKey(page, "OpenAI (ChatGPT)", "e2e-openai-key-0003");
  await tryIt.click();
  await expect(panel.getByText(/Hello there!/)).toBeVisible();
  expect(await page.content()).not.toContain("e2e-openai-key");

  // One the site has never heard of, from the company's own list.
  await removeModel(page, "OpenAI (ChatGPT)", "gpt-fake-new");
  await panel.getByLabel("Company").selectOption("openai");
  await panel.getByRole("combobox", { name: "Models", exact: true }).click();
  await expect(
    page.getByRole("option", { name: /^gpt-6.2-sol/ }),
  ).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Search Models from OpenAI" })
    .fill("new paid");
  await page.getByRole("option", { name: /^gpt-fake-new/ }).click();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await panel.getByRole("button", { name: "Add 1 model" }).click();
  await expect(page.getByText("gpt-fake-new added.")).toBeVisible();
  // It is on the list for good, not only on this page.
  await openModels(page);
  await chooseModel(page, "Main model", "gpt-fake-new");
  await chooseModel(page, "Backup", "Gemini 3.5 Flash-Lite");
  await chooseModel(page, "Second backup", "No backup");
  await panel.getByLabel("Questions a day").fill("250");
  await panel.getByRole("button", { name: "Save models" }).click();
  await expect(page.getByText(/Models saved/)).toBeVisible();

  await page.reload();
  await openModels(page);
  await expect(
    page.getByRole("combobox", { name: /^Main model/ }),
  ).toContainText("gpt-fake-new");
  await expect(panel.getByLabel("Questions a day")).toHaveValue("250");
  await page.setViewportSize({ width: 375, height: 700 });
  await expectAccessible(page);

  // Visitors read who gets their questions.
  await page.goto("/privacy-policy");
  await expect(page.getByText("are sent to OpenAI and Google.")).toBeVisible();

  // The next question goes to it; with a broken key, to the backup.
  const answeredBy = async (question: string) => {
    const reply = await page.request.post("/api/chat", {
      data: { question },
      headers: newVisitor(),
    });
    expect(reply.status()).toBe(200);
    await reply.text();
    await page.goto(
      `/admin/assistant?searchTerm=${encodeURIComponent(question)}`,
    );
    await page.getByRole("link", { name: question, exact: true }).click();
    await page.getByText("Details").last().click();
    return page.locator("dl").filter({ hasText: "Model" }).last();
  };
  const run = Date.now().toString(36);
  await expect(await answeredBy(`Who is he ${run}?`)).toContainText(
    "gpt-fake-new",
  );
  await openModels(page);
  await saveKey(page, "OpenAI (ChatGPT)", "a-wrong-key-0004");
  await expect(await answeredBy(`What does he do ${run}?`)).toContainText(
    "gemini",
  );

  await openModels(page);
  await deleteKey(page, "OpenAI (ChatGPT)");
  await chooseModel(page, "Main model", "Gemini 3.5 Flash-Lite");
  await chooseModel(page, "Backup", "No backup");
  await page.getByRole("button", { name: "Save models" }).click();
  await expect(page.getByText(/Models saved/)).toBeVisible();
  await removeModel(page, "OpenAI (ChatGPT)", "gpt-fake-new");
});

test("a company's models come as soon as it is chosen", async ({ page }) => {
  await signIn(page);
  const panel = await openModels(page);
  const company = panel.getByLabel("Company");
  const models = panel.getByRole("combobox", { name: "Models", exact: true });
  await expect(models).toBeDisabled();
  await expect(models).toContainText("Choose a company first");

  if (await panel.getByText(/Key saved, ends in 000[67]/).count())
    await deleteKey(page, "DeepSeek");
  await company.selectOption("deepseek");
  await expect(
    panel.getByText("Save a key for DeepSeek above to see its models."),
  ).toBeVisible();
  await expect(models).toBeDisabled();
  await expectAccessible(page);

  // Another key is another try, without choosing the company again.
  await saveKey(page, "DeepSeek", "a-wrong-key-0006");
  await expect(
    panel.getByText(/DeepSeek doesn't accept the key/),
  ).toBeVisible();
  await expectAccessible(page);
  await saveKey(page, "DeepSeek", "e2e-deepseek-key-0007");
  await expect(panel.getByText(/^1 models?, none of them free/)).toBeVisible();
  await models.click();
  await page.getByRole("option", { name: /^deepseek-fake-new/ }).click();
  await page.keyboard.press("Escape");
  await expect(
    panel.getByRole("button", { name: "Add 1 model" }),
  ).toBeEnabled();

  // What was ticked belongs to its company.
  await page.route("**/admin/settings", (route) =>
    route.request().method() === "POST" ? route.abort() : route.fallback(),
  );
  await company.selectOption("google");
  await expect(
    panel.getByRole("button", { name: "Add models" }),
  ).toBeDisabled();
  await expect(panel.getByText("The connection was lost.")).toBeVisible();
  await page.unroute("**/admin/settings");
  await panel.getByRole("button", { name: "Try again" }).click();
  await expect(company).toBeFocused();
  // Tab never skips the models, even when their list is still on its way.
  await page.keyboard.press("Tab");
  await expect(models).toBeFocused();
  await expect(models).toContainText("Tick the models you want");
  await page.setViewportSize({ width: 375, height: 700 });
  await expectAccessible(page);
  await deleteKey(page, "DeepSeek");
});

test("nothing is sent to anyone while it is off", async ({ page }) => {
  await turn(false);
  await page.goto("/contact");
  await expect(
    page.getByRole("button", { name: "Ask my portfolio assistant" }),
  ).toHaveCount(0);
  const answer = await page.request.post("/api/chat", {
    data: { question: "Anybody there?" },
  });
  expect(answer.status()).toBe(404);
  await turn(true);
});
