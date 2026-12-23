import type { ReactNode } from "react";
import { AdminFrame } from "@/components/admin/admin-frame";
import { LoadingBoundary } from "@/components/admin/loading-boundary";
import { UserMenuSkeleton } from "@/components/admin/skeletons";
import { UserMenuSlot } from "@/components/admin/user-menu-slot";

// The frame holds no request data of its own; only the signed-in user block
// does. This layout doesn't check the session: it doesn't re-render on client
// navigation anyway, so every page and service calls requireAdmin() itself and
// proxy.ts redirects signed-out visitors.
//
// The admin arrives as one finished page (see LoadingBoundary), so there is no
// static shell for Next to check. Placeholders for navigation live in each
// page folder's template.tsx.
export const instant = false;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AdminFrame
      userMenu={
        <LoadingBoundary fallback={<UserMenuSkeleton />}>
          <UserMenuSlot />
        </LoadingBoundary>
      }
    >
      {children}
    </AdminFrame>
  );
}
