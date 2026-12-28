import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

/** One statement on the server itself, outside the tests' own databases. */
export async function onServer<T>(
  url: string,
  run: (db: PrismaClient) => Promise<T>,
): Promise<T> {
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  try {
    return await run(db);
  } finally {
    await db.$disconnect();
  }
}

/** The same server, another database. */
export function withDatabase(url: string, name: string): string {
  const other = new URL(url);
  other.pathname = `/${name}`;
  return other.href;
}
