import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  can,
  isRole,
  permissionOf,
  type GuardedName,
} from "@/lib/auth/permissions";

const modules = path.resolve(import.meta.dirname, "../../src/server/modules");

describe("what a role may do", () => {
  it("keeps users, the audit log, visitors' questions, storage and their own limits from editors", () => {
    for (const permission of [
      "assistant",
      "audit",
      "editorAccess",
      "storage",
      "users",
    ] as const) {
      expect(can("ADMIN", permission)).toBe(true);
      expect(can("EDITOR", permission)).toBe(false);
    }
    for (const permission of ["account", "media", "posts", "projects"] as const)
      expect(can("EDITOR", permission)).toBe(true);
  });

  it("gives a role it doesn't know nothing", () => {
    expect(isRole("OWNER")).toBe(false);
  });

  it("asks for `users` in every action and route of the users module", () => {
    const names = readdirSync(path.join(modules, "users"))
      .filter((file) => /\.(actions|controller)\.ts$/.test(file))
      .flatMap((file) => [
        ...readFileSync(path.join(modules, "users", file), "utf8").matchAll(
          /(?:adminAction\(\s*|name: )"([^"]+)"/g,
        ),
      ])
      .map(([, name = ""]) => permissionOf(name as GuardedName));
    expect(names.length).toBeGreaterThan(10);
    expect(new Set(names)).toEqual(new Set(["users"]));
  });
});
