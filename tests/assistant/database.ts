import { execFileSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import type { TestProject } from "vitest/node";
import { env } from "../../src/env-node";
import { PrismaClient } from "../../src/generated/prisma/client";

/** Makes a fresh, migrated and seeded database for this run, and drops it after. */
export default async function setup(project: TestProject) {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  const server = new URL(env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL);
  const name = `assistant_test_${String(process.pid)}_${String(Date.now())}`;
  const drop = async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: server.href }),
    });
    await db.$executeRawUnsafe(
      `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`,
    );
    await db.$disconnect();
  };

  try {
    const own = new URL(server);
    own.pathname = `/${name}`;
    const prisma = (...args: string[]) =>
      execFileSync("pnpm", ["exec", "prisma", ...args], {
        env: {
          ...process.env,
          DATABASE_URL: own.href,
          DATABASE_URL_UNPOOLED: own.href,
          SEED_ADMIN_PASSWORD: "only-for-this-test",
        },
        stdio: "pipe",
      });
    // Creates the database as well.
    prisma("migrate", "deploy");
    prisma("db", "seed");
    project.provide("databaseUrl", own.href);
  } catch (error) {
    await drop();
    throw error;
  }
  return drop;
}

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}
