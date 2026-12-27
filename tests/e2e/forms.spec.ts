import { expect, test } from "@playwright/test";
import { EMAIL, PASSWORD, expectAccessible, signIn } from "./helpers";

// The browser checks a form with the schema of its Server Action, before
// anything is sent. The server's own check is in cms.spec.ts and api.spec.ts.

test("a field says what is wrong once it is left, and stops when it is right", async ({
  page,
}) => {
  const problems: string[] = [];
  let sent = 0;
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("request", (request) => {
    if (request.method() === "POST") sent += 1;
  });
  await page.goto("/contact");
  const form = page.getByRole("form", { name: "Contact form" });
  const email = form.getByLabel(/^Your email/);
  const message = form.getByLabel(/^Message/);

  // Passing through is no reason for a message.
  await email.focus();
  await message.focus();
  await expect(email).not.toHaveAttribute("aria-invalid", "true");

  await email.fill("someone@");
  await message.focus();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription(/name@example\.com/);
  await email.fill("someone@example.com");
  await expect(email).not.toHaveAttribute("aria-invalid", "true");

  // Everything is checked on submit, and nothing goes to the server.
  await form.getByRole("button", { name: /Send message/ }).click();
  await expect(form.getByLabel(/^Your name/)).toBeFocused();
  await expect(message).toHaveAttribute("aria-invalid", "true");
  expect(sent).toBe(0);
  // The Content-Security-Policy refuses `eval`, which Zod would try.
  expect(problems).toEqual([]);
});

test("two passwords are compared, and what only the server knows stays until it changes", async ({
  page,
}, info) => {
  test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");
  await signIn(page);
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "Add user" }).click();
  const form = page.getByRole("form", { name: "Add user" });
  const email = form.getByLabel(/^Email/);
  const repeat = form.getByLabel(/^Confirm password/);
  await form.getByLabel(/^Full name/).fill("E2E Forms");
  await email.fill(EMAIL ?? "");
  await form.getByLabel(/^Password/).fill("Correct-horse-1");
  await repeat.fill("Correct-horse-2");
  await form.getByRole("button", { name: "Create user" }).click();
  await expect(repeat).toHaveAccessibleDescription(/do not match/);

  await repeat.fill("Correct-horse-1");
  await form.getByRole("button", { name: "Create user" }).click();
  await expect(email).toHaveAccessibleDescription(/already in use/);
  await form.getByLabel(/^Full name/).fill("E2E Forms again");
  await expect(email).toHaveAccessibleDescription(/already in use/);
  await email.fill(`e2e-forms-${info.project.name}@example.com`);
  await expect(email).not.toHaveAttribute("aria-invalid", "true");
});

test("a long form can't be saved before it is right, and says what is missing", async ({
  page,
}) => {
  test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");
  await signIn(page);
  await page.goto("/admin/blogs/new");
  const form = page.getByRole("form", { name: "Bengali post" });
  const bar = form.locator("[data-save-bar]");
  const save = bar.getByRole("button", { name: "Create Bengali post" });
  const post = form.getByRole("textbox", { name: "Post", exact: true });
  const title = form.getByLabel(/^Title/);
  await expect(save).toBeDisabled();
  await expect(bar).toContainText("To save, fix:");
  await expect(bar).toContainText("and 1 more");
  // Nothing is red before anything was done.
  await expect(form.locator('[aria-invalid="true"]')).toHaveCount(0);
  await expectAccessible(page);

  await title.fill("A title");
  await form.getByLabel(/^Slug/).fill("a-title");
  await form.getByLabel(/^Summary/).fill("A summary that is long enough.");
  await expect(bar.getByRole("button", { name: "Title" })).toHaveCount(0);
  // The name leads to the field, also when that is the editor.
  await bar.getByRole("button", { name: "Post", exact: true }).click();
  await expect(post).toBeFocused();
  await expect(post).toHaveAttribute("aria-invalid", "true");
  await expect(post).toHaveAccessibleDescription(/\S/);
  await page.keyboard.type("Some words");
  await expect(save).toBeEnabled();
  await expect(bar).not.toContainText("To save, fix:");

  await title.fill("");
  await expect(save).toBeDisabled();
  await bar.getByRole("button", { name: "Title" }).click();
  await expect(title).toBeFocused();
});
