import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/core/db";

/** The database, or a transaction in it. Repository functions take one as their last argument. */
export type Tx = Prisma.TransactionClient;

/**
 * Runs several repository calls as one: all of them count, or none. Services
 * use it, so they never need the database client itself.
 */
export function transaction<T>(run: (tx: Tx) => Promise<T>): Promise<T> {
  return db.$transaction(run);
}
