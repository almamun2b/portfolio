import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/env";
import { AppError } from "@/server/core/errors/app-error";
import { apiRoute } from "@/server/core/http/route";
import { syncIfEnabled } from "./assistant.indexing";

const digest = (text: string) => createHash("sha256").update(text).digest();

/** The same time for any wrong answer, so it can't be guessed letter by letter. */
const isCron = (header: string | null) =>
  Boolean(env.CRON_SECRET) &&
  timingSafeEqual(
    digest(header ?? ""),
    digest(`Bearer ${env.CRON_SECRET ?? ""}`),
  );

/**
 * The daily job (vercel.json). It catches what no edit in the admin announces:
 * a deploy with new text in src/content, and documents that were left over
 * when the embedding quota ran out.
 */
export const cronRoute = apiRoute(
  { name: "assistant.cron", auth: "public" },
  async ({ req }) => {
    if (!isCron(req.headers.get("authorization")))
      throw AppError.notFound("Not found.");
    return (await syncIfEnabled()) ?? { status: "off" as const };
  },
);
