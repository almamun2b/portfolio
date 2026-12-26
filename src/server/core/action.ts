import "server-only";
import type { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { updateTags, type TagResolver } from "@/server/core/cache";
import { normalizeError } from "@/server/core/errors/normalize";
import { toFieldErrors } from "@/server/core/errors/zod-error";
import { logger, newRequestId } from "@/server/core/logger";
import { can, permissionOf, type GuardedName } from "@/lib/auth/permissions";
import { getStaff, type StaffUser } from "@/server/modules/auth/auth.guard";

// Every Server Action goes through one of these wrappers, which do the same
// steps in the same order: authenticate, parse with Zod, run the service,
// expire the mutation's cache tags, log, and return a typed result. Server
// Actions are public endpoints, so none of that is optional. Action files add
// "use server" and export the wrapped function; nothing here throws to the
// client.

export type ActionInput<S extends z.ZodType> = FormData | z.input<S>;

export type ActionFn<S extends z.ZodType, T> = (
  prevState: unknown,
  input: ActionInput<S>,
) => Promise<ActionResult<T>>;

interface ActionOptions<S extends z.ZodType, T> {
  /** Cache tags this mutation expires (updateTag) once it succeeded. */
  tags?: TagResolver<z.output<S>, T>;
}

/**
 * FormData to a plain object. A name that appears more than once (a group of
 * checkboxes) becomes an array, so multi-select fields work without JS.
 */
function toObject(input: unknown): unknown {
  if (!(input instanceof FormData)) return input;
  const out: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};
  for (const [key, value] of input.entries()) {
    const existing = out[key];
    if (existing === undefined) out[key] = value;
    else
      out[key] = Array.isArray(existing)
        ? [...existing, value]
        : [existing, value];
  }
  return out;
}

async function run<S extends z.ZodType, T>(
  name: string,
  guarded: boolean,
  schema: S,
  input: ActionInput<S>,
  options: ActionOptions<S, T>,
  handler: (data: z.output<S>, staff: StaffUser | null) => Promise<T>,
): Promise<ActionResult<T>> {
  const requestId = newRequestId();
  const started = Date.now();
  try {
    const staff = guarded ? await getStaff() : null;
    if (guarded && !staff) {
      logger.warn("action.unauthorized", { action: name, requestId });
      return {
        ok: false,
        error: "Your session has ended. Sign in again.",
        requestId,
      };
    }
    if (staff && !can(staff.role, permissionOf(name as GuardedName))) {
      logger.warn("action.forbidden", {
        action: name,
        actorId: staff.id,
        requestId,
      });
      return { ok: false, error: "You can't do that.", requestId };
    }
    const parsed = schema.safeParse(toObject(input));
    if (!parsed.success) {
      return {
        ok: false,
        error: "Check the highlighted fields.",
        fieldErrors: toFieldErrors(parsed.error),
        requestId,
      };
    }
    const data = await handler(parsed.data, staff);
    if (options.tags) updateTags(options.tags(parsed.data, data));
    logger.info("action.ok", {
      action: name,
      actorId: staff?.id,
      requestId,
      ms: Date.now() - started,
    });
    return { ok: true, data };
  } catch (error) {
    const failure = normalizeError(error, { requestId, name });
    return {
      ok: false,
      error: failure.message,
      fieldErrors: failure.fieldErrors,
      requestId,
    };
  }
}

/** Mutation for signed-in users whose role allows it: "posts.create" needs `posts`. */
export function adminAction<S extends z.ZodType, T = undefined>(
  name: GuardedName,
  schema: S,
  handler: (data: z.output<S>, staff: StaffUser) => Promise<T>,
  options: ActionOptions<S, T> = {},
): ActionFn<S, T> {
  return (_prev, input) =>
    run(name, true, schema, input, options, (data, staff) => {
      if (!staff) throw new Error("unreachable: checked above");
      return handler(data, staff);
    });
}

/** Action that runs before there is a session (sign-in). */
export function publicAction<S extends z.ZodType, T = undefined>(
  name: string,
  schema: S,
  handler: (data: z.output<S>) => Promise<T>,
  options: ActionOptions<S, T> = {},
): ActionFn<S, T> {
  return (_prev, input) =>
    run(name, false, schema, input, options, (data) => handler(data));
}
