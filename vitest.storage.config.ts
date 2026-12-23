import { mergeConfig } from "vitest/config";
import base from "./vitest.config.ts";

// `pnpm test:storage`: the same checks against the real Vercel Blob store and
// Cloudinary account in .env. A store without keys is skipped.
const config = mergeConfig(base, {
  // Its own, so that it can run beside `pnpm test`.
  cacheDir: "node_modules/.vitest-storage-cache",
});
config.test = {
  include: ["tests/storage/**/*.test.ts"],
  environment: "node",
  testTimeout: 60_000,
};
export default config;
