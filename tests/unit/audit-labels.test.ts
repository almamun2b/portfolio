import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { AUDIT_AREAS, auditLabel } from "@/lib/audit-labels";

it("every action the server writes has words and an area in the audit log", () => {
  // `action: "a.b"`, also when a condition picks one of two.
  const actions = globSync("src/server/modules/**/*.ts").flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/\baction:([^,;]+)/g)].flatMap(
      ([, value = ""]) =>
        [...value.matchAll(/"([a-z]+\.[a-z_.]+)"/gi)].map(
          ([, action = ""]) => action,
        ),
    ),
  );
  expect(actions.length).toBeGreaterThan(25);
  const areas = new Set<string>(AUDIT_AREAS.map(({ value }) => value));
  for (const action of new Set(actions)) {
    expect(auditLabel(action), action).not.toBe(action);
    const [area = ""] = action.split(".");
    expect(areas, action).toContain(area.replace(/^.+Category$/, "category"));
  }
});
