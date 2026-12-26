import type { Paginated, UserDTO } from "@/lib/dto";
import type {
  CreateUserInput,
  UpdateUserInput,
  UserListParams,
} from "@/lib/schemas/users";
import { writeAudit } from "@/server/core/audit";
import { CACHE_TAGS } from "@/server/core/cache";
import { AppError } from "@/server/core/errors/app-error";
import { transaction, type Tx } from "@/server/core/transaction";
import { hashPassword } from "@/server/core/password";
import { assertAccess, requireAccess } from "@/server/modules/auth/auth.guard";
import { cacheLife, cacheTag } from "next/cache";
import "server-only";
import * as sessions from "../sessions/sessions.repository";
import { isUniqueViolation, toUserDTO } from "./users.model";
import * as repo from "./users.repository";

const emailTaken = () =>
  AppError.conflict("That email is already in use.", {
    email: ["That email is already in use."],
  });

const gone = () => AppError.notFound("That user no longer exists.");

// ---- reads (authorize first, then cached + tagged) -------------------------
// Authorization reads cookies, so it stays outside the cached functions; the
// cache key is the plain params object. Every caller (page, action, API)
// shares one entry until a mutation expires the `users` tag.

export async function listUsers(
  params: UserListParams,
): Promise<Paginated<UserDTO>> {
  await requireAccess("users");
  return listUsersCached(params);
}

async function listUsersCached(
  params: UserListParams,
): Promise<Paginated<UserDTO>> {
  "use cache";
  // MEDIA too: a profile picture can be deleted from the library.
  cacheTag(CACHE_TAGS.USERS, CACHE_TAGS.MEDIA);
  cacheLife("admin");
  const { rows, meta } = await repo.findPage(params);
  return { data: rows.map(toUserDTO), meta };
}

/** Null when the id doesn't exist (the page responds with notFound()). */
export async function getUserById(id: string): Promise<UserDTO | null> {
  await requireAccess("users");
  return getUserByIdCached(id);
}

async function getUserByIdCached(id: string): Promise<UserDTO | null> {
  "use cache";
  cacheTag(CACHE_TAGS.USERS, CACHE_TAGS.user(id), CACHE_TAGS.MEDIA);
  cacheLife("admin");
  const row = await repo.findById(id);
  return row ? toUserDTO(row) : null;
}

// ---- writes (authorize, validate invariants, change + audit) ---------------
// Cache invalidation is declared in users.constants.ts (userTags) and applied
// by the action/route wrapper, so a service stays pure business logic.

export async function createUser(input: CreateUserInput): Promise<UserDTO> {
  const actor = await assertAccess("users");
  const email = input.email.trim().toLowerCase();
  const role = input.role ?? "EDITOR";
  if (await repo.emailExists(email)) throw emailTaken();
  const passwordHash = await hashPassword(input.password);
  try {
    const row = await transaction(async (tx) => {
      const created = await repo.create(
        {
          name: input.name.trim(),
          email,
          role,
          passwordHash,
          passwordChangedAt: new Date(),
        },
        tx,
      );
      await writeAudit(
        {
          actorId: actor.id,
          action: "user.create",
          targetType: "user",
          targetId: created.id,
          metadata: { email, role },
        },
        tx,
      );
      return created;
    });
    return toUserDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw emailTaken();
    throw error;
  }
}

export async function updateUser(input: UpdateUserInput): Promise<UserDTO> {
  const actor = await assertAccess("users");
  const before = await repo.findById(input.id);
  if (!before) throw gone();
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const role = input.role ?? before.role;
  if (role !== before.role && before.id === actor.id)
    throw AppError.conflict("You can't change your own role.", {
      role: ["Another admin has to change your role."],
    });
  try {
    const row = await transaction(async (tx) => {
      if (role !== "ADMIN" && before.role === "ADMIN")
        await assertAnotherActiveAdmin(tx, input.id);
      const updated = await repo.update(input.id, { name, email, role }, tx);
      await writeAudit(
        {
          actorId: actor.id,
          action: "user.update",
          targetType: "user",
          targetId: input.id,
          metadata: {
            from: { name: before.name, email: before.email, role: before.role },
            to: { name, email, role },
          },
        },
        tx,
      );
      return updated;
    });
    return toUserDTO(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw emailTaken();
    throw error;
  }
}

/**
 * Refuses to leave the system without an active admin. The rows stay locked
 * until the transaction ends, so two admins who disable or delete each other at
 * the same moment take turns, and the second one is refused.
 */
async function assertAnotherActiveAdmin(
  tx: Tx,
  excludeId: string,
): Promise<void> {
  const active = await repo.lockActiveAdmins(tx);
  if (!active.some((id) => id !== excludeId)) {
    throw AppError.conflict("At least one active admin must remain.");
  }
}

export async function setUserStatus(
  id: string,
  status: "ACTIVE" | "DISABLED",
): Promise<UserDTO> {
  const actor = await assertAccess("users");
  if (id === actor.id && status === "DISABLED") {
    throw AppError.conflict("You can't disable your own account.");
  }
  const target = await repo.findById(id);
  if (!target) throw gone();
  if (target.status === status) return toUserDTO(target);

  const row = await transaction(async (tx) => {
    if (status === "DISABLED") await assertAnotherActiveAdmin(tx, id);
    const updated = await repo.update(id, { status }, tx);
    if (status === "DISABLED") {
      // Sign them out everywhere, now.
      await sessions.revokeAll(id, undefined, tx);
    }
    await writeAudit(
      {
        actorId: actor.id,
        action: status === "DISABLED" ? "user.disable" : "user.enable",
        targetType: "user",
        targetId: id,
        metadata: { email: target.email },
      },
      tx,
    );
    return updated;
  });
  return toUserDTO(row);
}

export async function deleteUser(id: string): Promise<void> {
  const actor = await assertAccess("users");
  if (id === actor.id) {
    throw AppError.conflict("You can't delete your own account.");
  }
  const target = await repo.findById(id);
  if (!target) throw gone();

  await transaction(async (tx) => {
    if (target.status === "ACTIVE") await assertAnotherActiveAdmin(tx, id);
    await writeAudit(
      {
        actorId: actor.id,
        action: "user.delete",
        targetType: "user",
        targetId: id,
        metadata: { email: target.email, name: target.name },
      },
      tx,
    );
    await repo.remove(id, tx);
  });
}

/** An admin sets another user's password; that user is signed out everywhere. */
export async function setUserPassword(
  id: string,
  password: string,
): Promise<void> {
  const actor = await assertAccess("users");
  if (id === actor.id) {
    throw AppError.conflict("Change your own password from your account page.");
  }
  const target = await repo.findById(id);
  if (!target) throw gone();
  const passwordHash = await hashPassword(password);
  await transaction(async (tx) => {
    await repo.update(id, { passwordHash, passwordChangedAt: new Date() }, tx);
    await sessions.revokeAll(id, undefined, tx);
    await writeAudit(
      {
        actorId: actor.id,
        action: "user.password.reset",
        targetType: "user",
        targetId: id,
        metadata: { email: target.email },
      },
      tx,
    );
  });
}
