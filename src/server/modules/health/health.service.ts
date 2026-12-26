import "server-only";
import * as repo from "./health.repository";

/** A database round trip, for uptime checks. Throws when the database is down. */
export async function checkDatabase(): Promise<void> {
  await repo.ping();
}
