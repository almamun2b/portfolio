import { mergeConfig } from "vitest/config";
import base from "./vitest.config.ts";

// `pnpm assistant:eval`: see tests/assistant/eval.ts.
const config = mergeConfig(base, {});
config.test = {
  include: ["tests/assistant/eval.ts"],
  setupFiles: ["src/load-dotenv.ts"],
  environment: "node",
  testTimeout: 120_000,
};
export default config;
