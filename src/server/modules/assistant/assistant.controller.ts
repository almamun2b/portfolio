import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { createUIMessageStreamResponse } from "ai";
import type { NextRequest } from "next/server";
import { env } from "@/env";
import { CHAT_API } from "@/lib/assistant/chat";
import { askSchema, rateSchema } from "@/lib/schemas/assistant";
import { AppError } from "@/server/core/errors/app-error";
import { apiRoute } from "@/server/core/http/route";
import { assistantTags } from "./assistant.constants";
import {
  ask,
  forgetConversation,
  getChatState,
  KEEP_DAYS,
  rateAnswer,
  runDailyJob,
} from "./assistant.service";

// ---- the chat window -------------------------------------------------------

const COOKIE = "portfolio-chat";

/** Holds only a random key to the visitor's own conversation, and only goes to this address. */
const cookie = (value: string, maxAge: number) =>
  [
    `${COOKIE}=${value}`,
    `Path=${CHAT_API}`,
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Strict",
    ...(env.SITE_URL.startsWith("https:") ? ["Secure"] : []),
  ].join("; ");

const tokenOf = (req: NextRequest) =>
  req.cookies.get(COOKIE)?.value.slice(0, 100);

export const chatStateRoute = apiRoute(
  { name: "assistant.state", auth: "public" },
  ({ req }) => getChatState(tokenOf(req)),
);

export const askRoute = apiRoute(
  {
    name: "assistant.ask",
    auth: "public",
    body: askSchema,
    tags: () => assistantTags.ask(),
  },
  async ({ body, req }) => {
    const { stream, token } = await ask(
      body.question,
      tokenOf(req),
      req.signal,
    );
    return createUIMessageStreamResponse({
      stream,
      headers: {
        "Cache-Control": "private, no-store",
        "Set-Cookie": cookie(token, KEEP_DAYS * 24 * 60 * 60),
      },
    });
  },
);

export const rateRoute = apiRoute(
  {
    name: "assistant.rate",
    auth: "public",
    body: rateSchema,
    tags: () => assistantTags.rate(),
  },
  async ({ body, req }) => {
    await rateAnswer(tokenOf(req), body.turnId, body.rating);
    return null;
  },
);

export const forgetRoute = apiRoute(
  { name: "assistant.forget", auth: "public" },
  async ({ req }) => {
    await forgetConversation(tokenOf(req));
    return new Response(null, {
      status: 204,
      headers: { "Set-Cookie": cookie("", 0) },
    });
  },
);

// ---- the daily job ---------------------------------------------------------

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
    return runDailyJob();
  },
);
