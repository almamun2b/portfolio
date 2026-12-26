import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CACHE_TAGS } from "@/server/core/cache";
import { accountTags } from "@/server/modules/account/account.constants";
import { sessionTags } from "@/server/modules/sessions/sessions.constants";
import { blogCategoryTags } from "@/server/modules/blog-categories/blog-categories.constants";
import { projectCategoryTags } from "@/server/modules/project-categories/project-categories.constants";
import { mediaTags } from "@/server/modules/media/media.constants";
import { messageTags } from "@/server/modules/messages/messages.constants";
import { postTags } from "@/server/modules/posts/posts.constants";
import { projectTags } from "@/server/modules/projects/projects.constants";
import { settingsTags } from "@/server/modules/settings/settings.constants";
import { userTags } from "@/server/modules/users/users.constants";

const modules = path.resolve(import.meta.dirname, "../../src/server/modules");

describe("mutation tag maps", () => {
  it("creating a user refreshes the list, the stats, and the audit trail", () => {
    expect(userTags.create()).toEqual([
      CACHE_TAGS.USERS,
      CACHE_TAGS.DASHBOARD,
      CACHE_TAGS.AUDIT,
    ]);
  });

  it("editing a user refreshes that user too, but not the stats", () => {
    const tags = userTags.update({ id: "u1" });
    expect(tags).toContain(CACHE_TAGS.user("u1"));
    expect(tags).toContain(CACHE_TAGS.USERS);
    expect(tags).not.toContain(CACHE_TAGS.DASHBOARD);
  });

  it.each(["setStatus", "remove", "setPassword"] as const)(
    "%s also ends the user's sessions and updates the stats",
    (name) => {
      const tags = userTags[name]({ id: "u1" });
      expect(tags).toEqual(
        expect.arrayContaining([
          CACHE_TAGS.USERS,
          CACHE_TAGS.user("u1"),
          CACHE_TAGS.sessions("u1"),
          CACHE_TAGS.DASHBOARD,
          CACHE_TAGS.AUDIT,
        ]),
      );
    },
  );

  it("revoking a session targets the owner reported by the service", () => {
    const tags = sessionTags.revoke({ sessionId: "s1" }, { userId: "u9" });
    expect(tags).toContain(CACHE_TAGS.sessions("u9"));
  });

  it("changing your own password refreshes your user and sessions", () => {
    expect(accountTags.changePassword({}, { userId: "me" })).toEqual(
      expect.arrayContaining([
        CACHE_TAGS.user("me"),
        CACHE_TAGS.sessions("me"),
        // It ends your other sessions, which the dashboard counts.
        CACHE_TAGS.DASHBOARD,
      ]),
    );
  });

  it("a new profile picture refreshes your user and the users list", () => {
    expect(accountTags.setProfileImage({}, { userId: "me" })).toEqual(
      expect.arrayContaining([CACHE_TAGS.user("me"), CACHE_TAGS.USERS]),
    );
  });

  it("every mutation declares a tag set where it is wired", () => {
    // A new action or route that forgets `tags` would serve stale lists.
    const wiring = readdirSync(modules, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(actions|controller)\.ts$/.test(file))
      .map((file) => ({
        file,
        source: readFileSync(path.join(modules, file), "utf8"),
      }));
    for (const { file, source } of wiring) {
      const mutations = [
        ...source.matchAll(
          /adminAction\(|apiRoute\(\s*\{[^}]*?(?:body|name: "[a-z]+\.(?:create|update|set|delete|revoke|change)\w*")/gs,
        ),
      ];
      const declared = source.match(/tags:/g) ?? [];
      expect(declared.length, file).toBeGreaterThanOrEqual(mutations.length);
    }
  });
});

describe("content mutation tags reach the public site", () => {
  it("publishing or editing a project refreshes the public project lists and the stats", () => {
    for (const tags of [
      projectTags.update({ id: "p1" }),
      projectTags.remove({ id: "p1" }),
    ])
      expect(tags).toEqual(
        expect.arrayContaining([
          CACHE_TAGS.PROJECTS,
          CACHE_TAGS.project("p1"),
          CACHE_TAGS.DASHBOARD,
          CACHE_TAGS.AUDIT,
        ]),
      );
    expect(projectTags.create()).toContain(CACHE_TAGS.PROJECTS);
  });

  it("posts refresh the blog (and with it the Blog nav link)", () => {
    expect(postTags.create()).toContain(CACHE_TAGS.POSTS);
    expect(postTags.update({ id: "b1" })).toEqual(
      expect.arrayContaining([CACHE_TAGS.POSTS, CACHE_TAGS.post("b1")]),
    );
  });

  it("editing a project category refreshes projects, and a blog category refreshes posts", () => {
    for (const tags of [
      projectCategoryTags.update({ id: "pc1" }),
      projectCategoryTags.remove({ id: "pc1" }),
    ])
      expect(tags).toEqual(
        expect.arrayContaining([
          CACHE_TAGS.PROJECT_CATEGORIES,
          CACHE_TAGS.PROJECTS,
        ]),
      );

    for (const tags of [
      blogCategoryTags.update({ id: "bc1" }),
      blogCategoryTags.remove({ id: "bc1" }),
    ])
      expect(tags).toEqual(
        expect.arrayContaining([CACHE_TAGS.BLOG_CATEGORIES, CACHE_TAGS.POSTS]),
      );
  });

  it("a new category order reaches the public filters and the audit trail", () => {
    expect(projectCategoryTags.reorder()).toEqual([
      CACHE_TAGS.PROJECT_CATEGORIES,
      CACHE_TAGS.PROJECTS,
      CACHE_TAGS.AUDIT,
    ]);
    expect(blogCategoryTags.reorder()).toEqual([
      CACHE_TAGS.BLOG_CATEGORIES,
      CACHE_TAGS.POSTS,
      CACHE_TAGS.AUDIT,
    ]);
  });

  it("settings changes refresh the public profile", () => {
    expect(settingsTags.updateProfile()).toContain(CACHE_TAGS.SETTINGS);
    expect(settingsTags.updateSocials()).toContain(CACHE_TAGS.SETTINGS);
    expect(settingsTags.updateAssistant()).toContain(CACHE_TAGS.SETTINGS);
    expect(settingsTags.updateStorage()).toContain(CACHE_TAGS.SETTINGS);
  });

  it("a visitor's message updates the inbox count but writes no audit row", () => {
    const tags = messageTags.submit();
    expect(tags).toEqual(
      expect.arrayContaining([CACHE_TAGS.MESSAGES, CACHE_TAGS.DASHBOARD]),
    );
    expect(tags).not.toContain(CACHE_TAGS.AUDIT);
  });

  it("changing many messages refreshes the inbox and each of them", () => {
    expect(messageTags.bulk({ ids: ["a", "b"] })).toEqual([
      CACHE_TAGS.MESSAGES,
      CACHE_TAGS.message("a"),
      CACHE_TAGS.message("b"),
      CACHE_TAGS.DASHBOARD,
      CACHE_TAGS.AUDIT,
    ]);
  });

  it("changing a media file refreshes the library, that file and the audit trail", () => {
    for (const tags of [
      mediaTags.update({ id: "m1" }, { moved: false }),
      mediaTags.remove({ id: "m1" }),
    ])
      expect(tags).toEqual([
        CACHE_TAGS.MEDIA,
        CACHE_TAGS.media("m1"),
        CACHE_TAGS.AUDIT,
      ]);
    // Posts and projects hold the file's address.
    const moved = mediaTags.update({ id: "m1" }, { moved: true });
    expect(moved).toContain(CACHE_TAGS.POSTS);
    expect(moved).toContain(CACHE_TAGS.PROJECTS);
    // ... and the profile the one of the CV.
    expect(moved).toContain(CACHE_TAGS.SETTINGS);
    expect(mediaTags.removeMany({ ids: ["m1", "m2"] })).toEqual([
      CACHE_TAGS.MEDIA,
      CACHE_TAGS.AUDIT,
      CACHE_TAGS.media("m1"),
      CACHE_TAGS.media("m2"),
    ]);
    expect(mediaTags.create()).toContain(CACHE_TAGS.MEDIA);
    expect(mediaTags.sync(null, { moved: ["m1"] })).toEqual([
      CACHE_TAGS.MEDIA,
      CACHE_TAGS.AUDIT,
      CACHE_TAGS.media("m1"),
    ]);
  });
});
