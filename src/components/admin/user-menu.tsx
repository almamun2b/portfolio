"use client";

import { cn } from "cn";
import { ChevronsUpDown, ExternalLink, LogOut, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Dropdown,
  DropdownForm,
  DropdownLink,
  DropdownSeparator,
  DropdownSubmit,
} from "@/components/ui/dropdown";
import { ROLE_LABELS, type Role } from "@/lib/auth/permissions";
import { signOutAction } from "@/server/modules/auth/auth.actions";

export interface MenuUser {
  name: string | null;
  email: string;
  imageUrl: string | null;
  role: Role;
}

/**
 * The signed-in user block at the bottom of the sidebar. In the collapsed rail
 * (the `collapsed:` variant) it leaves just the avatar; the button keeps its
 * "Account menu" name. The menu opens above the block (it sits at the bottom
 * of the viewport) and starts at its left edge, in the narrow rail too.
 */
export function UserMenu({ user }: { user: MenuUser }) {
  return (
    // `data-role` is what the `editor:` variant looks for (globals.css).
    <div data-role={user.role} className="border-t border-border px-3 py-1.5">
      <Dropdown
        label="Account menu"
        named
        triggerClassName="flex h-11 w-full items-center gap-3 rounded-2xl px-2 text-left hover:bg-muted"
        trigger={
          <>
            <Avatar
              name={user.name}
              email={user.email}
              src={user.imageUrl}
              size="sm"
            />
            <span
              className={cn(
                "flex min-w-0 flex-1 flex-col leading-tight transition-opacity duration-200",
                "collapsed:w-0 collapsed:flex-none collapsed:overflow-hidden collapsed:opacity-0",
              )}
            >
              <span className="truncate text-sm font-medium text-foreground">
                {user.name ?? ROLE_LABELS[user.role]}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {user.email}
              </span>
            </span>
            <ChevronsUpDown
              aria-hidden="true"
              className="size-4 shrink-0 collapsed:hidden"
            />
            <span className="sr-only">Account menu</span>
          </>
        }
      >
        <div role="presentation" className="px-3 py-2">
          <p className="truncate text-sm font-semibold">
            {user.name ?? "Unnamed"}
          </p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <div className="mt-2">
            <Badge variant="secondary" size="sm">
              {ROLE_LABELS[user.role]}
            </Badge>
          </div>
        </div>
        <DropdownSeparator />
        <DropdownLink
          href="/admin/account"
          icon={<UserRound aria-hidden="true" />}
        >
          Profile
        </DropdownLink>
        <DropdownLink
          href="/"
          icon={<ExternalLink aria-hidden="true" />}
          target="_blank"
        >
          View website
        </DropdownLink>
        <DropdownForm action={signOutAction}>
          <DropdownSubmit
            icon={<LogOut aria-hidden="true" />}
            className="text-error"
          >
            Log out
          </DropdownSubmit>
        </DropdownForm>
      </Dropdown>
    </div>
  );
}
