import { execFileSync } from "node:child_process";
import type { TestProject } from "vitest/node";
import { env } from "../../src/env-node";
import { onServer, withDatabase } from "./server";

/** Makes a migrated and seeded database for this run. Every test file gets a copy of it (use-database.ts), and all of them are dropped after. */
export default async function setup(project: TestProject) {
  const server = env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL;
  if (!server) throw new Error("DATABASE_URL is not set.");
  const name = `assistant_test_${String(process.pid)}_${String(Date.now())}`;
  const url = withDatabase(server, name);

  const drop = () =>
    onServer(server, async (db) => {
      const made = await db.$queryRaw<{ datname: string }[]>`
        SELECT datname FROM pg_database WHERE starts_with(datname, ${name})`;
      for (const { datname } of made)
        await db.$executeRawUnsafe(`DROP DATABASE "${datname}" WITH (FORCE)`);
    });

  try {
    const prisma = (...args: string[]) =>
      execFileSync("pnpm", ["exec", "prisma", ...args], {
        env: {
          ...process.env,
          DATABASE_URL: url,
          DATABASE_URL_UNPOOLED: url,
          SEED_ADMIN_PASSWORD: "only-for-this-test",
        },
        stdio: "pipe",
      });
    // Creates the database as well.
    prisma("migrate", "deploy");
    prisma("db", "seed");
    project.provide("server", server);
    project.provide("template", name);
  } catch (error) {
    await drop();
    throw error;
  }
  return drop;
}

declare module "vitest" {
  export interface ProvidedContext {
    server: string;
    template: string;
  }
}
