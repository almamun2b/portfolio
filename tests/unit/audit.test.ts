import { beforeEach, describe, expect, it, vi } from "vitest";
import { writeAudit } from "@/server/core/audit";

const createMany = vi.hoisted(() => vi.fn());
vi.mock("@/server/core/db", () => ({ db: { auditLog: { createMany } } }));
vi.mock("@/server/core/request-context", () => ({
  getClientIp: () => Promise.resolve("203.0.113.7"),
  getUserAgent: () => Promise.resolve(null),
}));
vi.mock("@/server/core/logger", () => ({ logger: { error: vi.fn() } }));

describe("writeAudit", () => {
  const event = { action: "user.disable" };
  beforeEach(() => {
    createMany.mockReset().mockRejectedValue(new Error("no audit table"));
  });

  it("fails the transaction it belongs to, so success is never reported for a change that was undone", async () => {
    const tx = { auditLog: { createMany } } as unknown as Parameters<
      typeof writeAudit
    >[1];
    await expect(writeAudit(event, tx)).rejects.toThrow("no audit table");
  });

  it("never keeps anyone from signing in when it stands alone", async () => {
    await expect(writeAudit(event)).resolves.toBeUndefined();
  });
});
