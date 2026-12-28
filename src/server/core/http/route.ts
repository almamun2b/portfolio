import "server-only";
import type { NextRequest } from "next/server";
import type { z } from "zod";
import type { PaginationMeta } from "@/lib/dto";
import { can, permissionOf, type GuardedName } from "@/lib/auth/permissions";
import { toFieldErrors } from "@/lib/form-data";
import { expireTags } from "@/server/core/cache";
import { AppError } from "@/server/core/errors/app-error";
import { normalizeError } from "@/server/core/errors/normalize";
import { logger, newRequestId } from "@/server/core/logger";
import { refreshKnowledge } from "@/server/modules/assistant/assistant.trigger";
import {
  getSession,
  getStaff,
  type StaffUser,
} from "@/server/modules/auth/auth.guard";
import { assertSameOrigin, readBody } from "./request";
import { fail, ok } from "./response";

// The controller wrapper: authenticate, CSRF-check, parse params/query/body
// with Zod, run the service, expire the mutation's tags, and answer in the
// starter's envelope. Route Handlers are public endpoints, so every one goes
// through here; errors leave through normalizeError like Server Actions do.

type Params = Record<string, string | string[] | undefined>;
export interface RouteContext {
  params: Promise<Params>;
}

interface Parts<P, Q, B> {
  params: P;
  query: Q;
  body: B;
}

/**
 * "admin" needs a signed-in user whose role allows it, by the first part of
 * the name ("posts.create" needs `posts`); "public" needs nothing. The name is
 * also what the logs show.
 */
type Access =
  { name: GuardedName; auth: "admin" } | { name: string; auth: "public" };

type Config<
  T,
  P extends z.ZodType,
  Q extends z.ZodType,
  B extends z.ZodType,
> = Access & {
  params?: P;
  query?: Q;
  body?: B;
  /** Success status; 201 for creates. */
  status?: number;
  message?: string;
  /** Tags to expire after a successful mutation. */
  tags?: (
    input: Parts<z.output<P>, z.output<Q>, z.output<B>>,
    result: T,
  ) => readonly string[];
};

interface Ctx<P, Q, B> extends Parts<P, Q, B> {
  staff: StaffUser | null;
  req: NextRequest;
}

function isPaginated(value: unknown): value is {
  data: unknown;
  meta: PaginationMeta;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    "meta" in value &&
    typeof (value as { meta: { totalPage?: unknown } }).meta.totalPage ===
      "number"
  );
}

function parse<S extends z.ZodType>(schema: S | undefined, value: unknown) {
  if (!schema) return undefined as z.output<S>;
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw AppError.validation(
      "Check the highlighted fields.",
      toFieldErrors(parsed.error),
    );
  }
  return parsed.data;
}

async function authenticate(access: Access): Promise<StaffUser | null> {
  if (access.auth === "public") return null;
  const staff = await getStaff();
  if (staff && can(staff.role, permissionOf(access.name))) return staff;
  // Someone signed in without the permission must not learn the API exists.
  if (await getSession()) throw AppError.notFound("Not found.");
  throw AppError.unauthorized();
}

export function apiRoute<
  T,
  P extends z.ZodType = z.ZodType<undefined>,
  Q extends z.ZodType = z.ZodType<undefined>,
  B extends z.ZodType = z.ZodType<undefined>,
>(
  config: Config<T, P, Q, B>,
  handler: (ctx: Ctx<z.output<P>, z.output<Q>, z.output<B>>) => Promise<T>,
) {
  return async (req: NextRequest, context: RouteContext): Promise<Response> => {
    const requestId = newRequestId();
    const started = Date.now();
    try {
      assertSameOrigin(req);
      const staff = await authenticate(config);
      const input: Parts<z.output<P>, z.output<Q>, z.output<B>> = {
        params: parse(config.params, await context.params),
        query: parse(
          config.query,
          Object.fromEntries(req.nextUrl.searchParams),
        ),
        body: parse(config.body, config.body ? await readBody(req) : undefined),
      };
      const result = await handler({ ...input, staff, req });
      if (config.tags) {
        const tags = config.tags(input, result);
        expireTags(tags);
        refreshKnowledge(tags);
      }
      logger.info("route.ok", {
        route: config.name,
        actorId: staff?.id,
        requestId,
        ms: Date.now() - started,
      });
      // A stream (the assistant's answer) is no JSON envelope and goes out as it is.
      if (result instanceof Response) return result;
      const options = { status: config.status, message: config.message };
      return isPaginated(result)
        ? ok(req, result.data, { ...options, meta: result.meta })
        : ok(req, result, options);
    } catch (error) {
      return fail(req, normalizeError(error, { requestId, name: config.name }));
    }
  };
}
