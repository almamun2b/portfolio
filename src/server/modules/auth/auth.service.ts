import "server-only";
import { signInSchema } from "@/lib/schemas/auth";
import { writeAudit } from "@/server/core/audit";
import { consume, minutes, peek, reset } from "@/server/core/rate-limit";
import { db } from "@/server/core/db";
import { AppError } from "@/server/core/errors/app-error";
import { logger } from "@/server/core/logger";
import { verifyDummy, verifyPassword } from "@/server/core/password";
import { getClientIp } from "@/server/core/request-context";

const WINDOW_MS = 15 * 60 * 1000;
/** One address trying one account. */
const PER_IDENTITY = 5;
/** One address, whatever the account. */
const PER_IP = 30;
/**
 * One account, from any number of addresses. High, because reaching it also
 * keeps the owner out for the rest of the window.
 */
const PER_ACCOUNT = 50;

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  role: "ADMIN";
}

async function limits(email: string) {
  const ip = await getClientIp();
  return [
    { key: `signin:ip:${ip}`, limit: PER_IP },
    { key: `signin:id:${ip}:${email}`, limit: PER_IDENTITY },
    { key: `signin:account:${email}`, limit: PER_ACCOUNT },
  ] as const;
}

/**
 * Friendly pre-check for the sign-in form. It doesn't count an attempt; the
 * enforcing check is in verifyCredentials(), which also guards the raw
 * /api/auth endpoint.
 */
export async function assertSignInAllowed(email: string): Promise<void> {
  const checks = await Promise.all(
    (await limits(email.trim().toLowerCase())).map(({ key, limit }) =>
      peek(key, limit),
    ),
  );
  const blocked = checks.find((r) => !r.allowed);
  if (blocked) {
    throw AppError.rateLimited(
      `Too many sign-in attempts. Try again in about ${String(minutes(blocked.retryAfterSec))} minutes.`,
    );
  }
}

/**
 * The Credentials `authorize` implementation. Returns null for every failure
 * (unknown email, wrong password, disabled account, rate limited) so callers
 * can't tell them apart; the audit log records the real reason.
 */
export async function verifyCredentials(
  raw: unknown,
): Promise<AuthUser | null> {
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { email, password } = parsed.data;
  const [ip, identity, account] = await limits(email);
  const checks = await Promise.all(
    [ip, identity, account].map(({ key, limit }) =>
      consume(key, limit, WINDOW_MS),
    ),
  );
  if (checks.some((check) => !check.allowed)) {
    // One entry per window and no password check: a blocked attempt must stay
    // cheap, or the limit itself could be used to fill the log and the CPU.
    if (checks.some((check) => check.justBlocked)) {
      // The address is in the audit log only, not in the server's own log.
      logger.warn("auth.signin.rate_limited");
      await writeAudit({ action: "auth.signin.blocked", metadata: { email } });
    }
    return null;
  }

  const user = await db.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      passwordHash: true,
    },
  });

  let valid = false;
  if (user?.passwordHash)
    valid = await verifyPassword(user.passwordHash, password);
  else await verifyDummy(password);

  if (!user || !valid || user.status !== "ACTIVE") {
    const reason = !user
      ? "unknown_user"
      : !valid
        ? "bad_password"
        : "disabled";
    logger.warn("auth.signin.failed", { reason });
    await writeAudit({
      actorId: user?.id ?? null,
      action: "auth.signin.failed",
      targetType: user ? "user" : undefined,
      targetId: user?.id,
      metadata: { email, reason },
    });
    return null;
  }

  await reset(identity.key, account.key);
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}
