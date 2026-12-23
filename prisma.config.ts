import { defineConfig } from "prisma/config";
import { env } from "./src/env-node";

export default defineConfig({
  schema: "prisma/schema",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx ./prisma/seed.ts",
  },
  datasource: {
    // Prefer a direct connection for Prisma CLI operations; `prisma generate`
    // still runs without a database URL, while app queries use DATABASE_URL.
    url: env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL,
  },
});
