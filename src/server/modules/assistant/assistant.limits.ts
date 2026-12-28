import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/env";
import { AppError } from "@/server/core/errors/app-error";
import { logger } from "@/server/core/logger";
import { consume } from "@/server/core/rate-limit";
import { getClientIp } from "@/server/core/request-context";
import { getDailyLimit } from "../ai-models/ai-models.reader";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const PER_MINUTE = 6;
const PER_DAY = 50;

/** An IPv6 network belongs to one visitor, who can use any address in it. */
const networkOf = (ip: string) =>
  ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;

/** The address itself is never stored, and without the secret it can't be worked out. */
const hashOf = (ip: string) =>
  createHmac("sha256", env.AUTH_SECRET ?? "no secret")
    .update(networkOf(ip))
    .digest("base64url")
    .slice(0, 22);

/**
 * Every question costs money, so it is counted before anything else happens.
 * The visitor's own limits come first: someone who is already stopped can't
 * use up the day for everybody.
 */
export async function countQuestion(): Promise<void> {
  const visitor = hashOf(await getClientIp());
  const limits = [
    {
      key: `chat:minute:${visitor}`,
      limit: PER_MINUTE,
      window: MINUTE,
      message: "That was a lot at once. Please try again in a minute.",
    },
    {
      key: `chat:day:${visitor}`,
      limit: PER_DAY,
      window: DAY,
      message:
        "You have asked all the questions I can take from one visitor today. The contact details below reach a person.",
    },
    {
      key: "chat:everyone",
      limit: await getDailyLimit(),
      window: DAY,
      message:
        "I have answered all the questions I can for today. The contact details below reach a person.",
    },
  ];
  for (const { key, limit, window, message } of limits) {
    const { allowed, justBlocked } = await consume(key, limit, window);
    if (allowed) continue;
    if (justBlocked)
      logger.warn("assistant.limit_reached", { limit: key.split(":")[1] });
    throw AppError.rateLimited(message);
  }
}
