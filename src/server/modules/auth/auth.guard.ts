import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  can,
  isRole,
  type Permission,
  type Role,
} from "@/lib/auth/permissions";
import { ADMIN_SIGN_IN } from "@/lib/auth/safe-path";
import { AppError } from "@/server/core/errors/app-error";
import { auth } from "./auth.config";
import { readAdminProfile } from "./auth.model";

/** Someone with an account, whatever the role. */
export interface StaffUser {
  id: string;
  email: string;
  name: string | null;
  imageUrl: string | null;
  role: Role;
}

/**
 * The Auth.js session (null when signed out or the Session row is dead). Once
 * per request. Auth.js draws a random CSRF token on every call, which a
 * prerender may not do, so `connection()` first marks this as request-time
 * work (a session is per-request by nature anyway).
 */
export const getSession = cache(async () => {
  await connection();
  return auth();
});

/**
 * The signed-in user, re-read so a change of role or disabling takes effect on the
 * next request, not when the cookie expires. Never redirects: for Server
 * Actions, Route Handlers and service writes. Runs once per request.
 */
export const getStaff = cache(async (): Promise<StaffUser | null> => {
  const session = await getSession();
  const id = session?.user.id;
  if (!id) return null;
  const user = await readAdminProfile(id);
  if (user?.status !== "ACTIVE" || !isRole(user.role)) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    imageUrl: user.image?.url ?? null,
    role: user.role,
  };
});

/** For pages and service reads that any signed-in user may see: their own things. */
export async function requireStaff(): Promise<StaffUser> {
  const staff = await getStaff();
  if (staff) return staff;
  if (await getSession()) notFound();
  redirect(ADMIN_SIGN_IN);
}

/**
 * For pages and service reads. No session -> sign-in page; a role without the
 * permission gets a 404 so the area isn't revealed.
 */
export async function requireAccess(
  permission: Permission,
): Promise<StaffUser> {
  const staff = await requireStaff();
  if (!can(staff.role, permission)) notFound();
  return staff;
}

/** For service writes: throws an AppError that the action/route layer turns into a result. */
export async function assertAccess(permission: Permission): Promise<StaffUser> {
  const staff = await getStaff();
  if (!staff) throw AppError.unauthorized();
  if (!can(staff.role, permission)) throw AppError.forbidden();
  return staff;
}
