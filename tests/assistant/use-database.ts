import { randomUUID } from "node:crypto";
import { inject, vi } from "vitest";
import { onServer, withDatabase } from "./server";

// Before anything reads src/env.ts: a fresh copy of the seeded database for
// this file, and no key, so that nothing here can reach a real model.
const template = inject("template");
const name = `${template}_${randomUUID().slice(0, 8)}`;
await onServer(inject("server"), (db) =>
  db.$executeRawUnsafe(`CREATE DATABASE "${name}" TEMPLATE "${template}"`),
);
vi.stubEnv("DATABASE_URL", withDatabase(inject("server"), name));
vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
vi.stubEnv("OPENROUTER_API_KEY", "");
