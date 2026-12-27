import { inject, vi } from "vitest";

// Before anything reads src/env.ts: the test's database, and no key, so that
// nothing here can reach a real model.
vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
vi.stubEnv("OPENROUTER_API_KEY", "");
