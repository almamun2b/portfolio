import { mergeConfig } from "vitest/config";
import base from "./vitest.config.ts";

// `pnpm test:assistant`: the assistant's index in a real PostgreSQL, with a
// made-up embedding model. The tests make a database of their own on the server
// of DATABASE_URL and remove it again; the site's own is never touched.
const config = mergeConfig(base, {
  // Its own, so that it can run beside `pnpm test`.
  cacheDir: "node_modules/.vitest-assistant-cache",
});
config.test = {
  include: ["tests/assistant/**/*.test.ts"],
  globalSetup: ["tests/assistant/database.ts"],
  setupFiles: ["tests/assistant/use-database.ts"],
  environment: "node",
  // Copying a database waits for other copies.
  fileParallelism: false,
  testTimeout: 30_000,
};
export default config;
