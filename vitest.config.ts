import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // next.config.ts does this for the site.
  define: { __CREDIT__: JSON.stringify("© Owner · https://site.test") },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // `server-only` throws outside React Server Components.
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/empty.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
