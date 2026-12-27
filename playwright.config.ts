import { defineConfig, devices } from "@playwright/test";
import { env } from "./src/env-node";
import { ASSISTANT_ENV, FAKE_GEMINI_PORT } from "./tests/e2e/assistant-server";

// Use E2E_BASE_URL for an existing server; otherwise Playwright starts standalone.
const port = 3100;
const external = env.E2E_BASE_URL;

const desktop = devices["Desktop Chrome"];
const mobile = devices["Pixel 7"];
// The whole list of categories, and the one resume, background and assistant:
// other tests touch these too, so they run after them. Alone: add `--no-deps`.
const LAST = [
  "**/category-order.spec.ts",
  "**/resume.spec.ts",
  "**/background.spec.ts",
  "**/assistant.spec.ts",
];

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: env.CI,
  retries: env.CI ? 1 : 0,
  reporter: env.CI ? "github" : "list",
  // A save on a busy machine can take longer than the default five seconds.
  expect: { timeout: 10_000 },
  use: {
    baseURL: external ?? `http://localhost:${String(port)}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", testIgnore: LAST, use: desktop },
    { name: "mobile", testIgnore: LAST, use: mobile },
    ...[
      {
        name: "order-desktop",
        // A machine without a graphics card draws WebGL in software.
        use: {
          ...desktop,
          launchOptions: {
            args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
          },
        },
      },
      { name: "order-mobile", use: mobile },
    ].map((project) => ({
      ...project,
      testMatch: LAST,
      dependencies: ["desktop", "mobile"],
    })),
  ],
  ...(external
    ? {}
    : {
        webServer: [
          {
            command: `tsx tests/e2e/fake-gemini.ts ${String(FAKE_GEMINI_PORT)}`,
            url: `http://127.0.0.1:${String(FAKE_GEMINI_PORT)}`,
            reuseExistingServer: !env.CI,
          },
          {
            command: "node .next/standalone/server.js",
            env: {
              PORT: String(port),
              HOSTNAME: "127.0.0.1",
              ...ASSISTANT_ENV,
            },
            url: `http://localhost:${String(port)}`,
            reuseExistingServer: !env.CI,
          },
        ],
      }),
});
