import { test } from "@playwright/test";
import type { Profile } from "../../src/lib/schemas/content";
import { EMAIL, PASSWORD, expect, expectAccessible, signIn } from "./helpers";

// Changes the one resume of the site, so it runs after the other tests and on
// one device only (playwright.config.ts).
test.skip(!EMAIL || !PASSWORD, "needs a seeded admin");

/** What the settings form sends for a profile (toProfileForm on the server). */
const toForm = (profile: Profile) => ({
  ...profile,
  roles: profile.roles.join("\n"),
  about: profile.about.join("\n"),
  phoneDisplay: profile.phone.display,
  phoneHref: profile.phone.href,
  availabilityOpen: profile.availability.open,
  availabilityLabel: profile.availability.label,
  availabilityDetail: profile.availability.detail,
  primaryStack: profile.primaryStack.join(","),
  stack: profile.stack.join(","),
  resumeHref: profile.resume.href,
  resumeFileName: profile.resume.fileName,
  languages: profile.languages
    .map(({ name, level }) => `${name} | ${level}`)
    .join("\n"),
});

test("a resume uploaded in Settings is the one the site gives", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "order-desktop", "there is one resume");
  test.setTimeout(90_000);
  const { request } = page;
  const name = `cv-${Date.now().toString(36)}`;
  /** Of one length, so only the content tells two of them apart. */
  const content = (version: string) =>
    `%PDF-1.4\n% ${name} ${version}\n%%EOF\n`;
  await signIn(page);
  const settings = async () =>
    (
      (await (await request.get("/api/settings")).json()) as {
        data: { profile: Profile };
      }
    ).data.profile;
  const files = async (filter = "") =>
    (
      (await (
        await request.get(`/api/media?limit=10&searchTerm=${name}${filter}`)
      ).json()) as { data: { id: string; url: string }[] }
    ).data;
  const before = await settings();

  try {
    // From the start, so a resume that is there already isn't the one replaced.
    await request.put("/api/settings/profile", {
      data: { ...toForm(before), resumeHref: "/resume.pdf" },
    });
    await page.goto("/admin/settings");
    const card = page.getByRole("group", { name: "Resume (PDF)" });
    const save = page.getByRole("button", { name: "Save profile" });
    const choose = async (file: string, mimeType: string, version = "a") => {
      const window = page.waitForEvent("filechooser");
      await card.getByRole("button", { name: "Update resume" }).click();
      await (
        await window
      ).setFiles([
        { name: file, mimeType, buffer: Buffer.from(content(version)) },
      ]);
    };

    await choose("notes.txt", "text/plain");
    await expect(card.getByText(/This file type isn't allowed/)).toBeVisible();
    await choose(`${name}.pdf`, "application/pdf");
    await expect(card.getByText(`${name}.pdf`)).toBeVisible();
    await expect(card.getByRole("status")).toContainText(
      "Uploaded when you save",
    );
    expect(await files()).toEqual([]);
    await page.setViewportSize({ width: 375, height: 800 });
    await expectAccessible(page);

    // One that can't be sent leaves the old one in place.
    await page.route("**/api/media/upload/**", (route) => route.abort());
    await save.click();
    await expect(
      page.getByText(/resume could not be uploaded, so nothing was saved/),
    ).toBeVisible();
    expect((await settings()).resume.href).toBe("/resume.pdf");
    await page.unroute("**/api/media/upload/**");
    await save.click();
    await expect(page.getByText(/Profile saved/)).toBeVisible();
    await expect(card.getByRole("status")).toHaveText("On the site now");

    // One address, on every page and for whoever has an old link.
    const given = async (path: string) => (await request.get(path)).text();
    for (const path of ["/", "/about"])
      expect(await given(path), path).toContain('href="/resume.pdf"');
    for (const path of ["/resume.pdf", "/mamun.pdf"])
      expect(await given(path), path).toBe(content("a"));
    const { etag = "" } = (await request.get("/resume.pdf")).headers();
    expect(await files()).toHaveLength(1);

    // The next one takes its place, and browsers that kept the old one see it.
    await choose(`${name}-new.pdf`, "application/pdf", "b");
    await save.click();
    await expect(card.getByRole("status")).toHaveText("On the site now");
    const next = await request.get("/resume.pdf", {
      headers: { "If-None-Match": etag },
      maxRedirects: 0,
    });
    expect(next.status()).toBe(200);
    expect(await next.text()).toBe(content("b"));
    expect(await files("&usage=UNUSED")).toEqual([]);
    expect(await files()).toHaveLength(1);
  } finally {
    await request.put("/api/settings/profile", { data: toForm(before) });
    for (const { id } of await files())
      await request.delete(`/api/media/${id}`);
  }
  // The one that comes with the site, as nothing is uploaded any more.
  const first = await request.get("/resume.pdf");
  expect(first.headers()["content-type"]).toContain("application/pdf");
  expect((await settings()).resume.href).toBe(before.resume.href);
});
