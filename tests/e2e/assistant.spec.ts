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
// (playwright.config.ts). The model behind it is tests/e2e/fake-gemini.ts.
test.describe.configure({ mode: "serial", timeout: 90_000 });
test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");
test.skip(Boolean(env.E2E_BASE_URL), "needs the stand-in for the model");

// Six questions a minute per visitor: each run is another visitor.
const part = () => String(Math.floor(Math.random() * 250) + 1);
test.use({
  extraHTTPHeaders: { "x-forwarded-for": `10.${part()}.${part()}.${part()}` },
});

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

test.beforeAll(async ({ playwright }, info) => {
  test.skip(info.project.name !== "order-desktop", "there is one switch");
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
  await page.getByText("Details").click();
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
  await expect(page.getByText(/the knowledge is up to date/)).toBeVisible();
  await expectAccessible(page);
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
