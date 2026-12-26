import "server-only";
import { db } from "@/server/core/db";

/** The smallest question a database can answer. */
export const ping = () => db.$queryRaw`SELECT 1`;
