import { randomUUID } from "node:crypto";
import { inject, vi } from "vitest";
import { onServer, withDatabase } from "./server";

// Before anything reads src/env.ts: a fresh copy of the seeded database for
// this file, and an address without a model, so that nothing here can reach a
// real one with a key that the seeded database may have.
const template = inject("template");
const name = `${template}_${randomUUID().slice(0, 8)}`;
await onServer(inject("server"), (db) =>
  db.$executeRawUnsafe(`CREATE DATABASE "${name}" TEMPLATE "${template}"`),
);
vi.stubEnv("DATABASE_URL", withDatabase(inject("server"), name));
// Nobody listens there: a test that asks a model without a stand-in fails.
vi.stubEnv("AI_BASE_URL", "http://127.0.0.1:9");
vi.stubEnv("AUTH_SECRET", "a-secret-for-the-tests-of-the-assistant-0001");
