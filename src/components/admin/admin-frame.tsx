"use client";

import { usePathname } from "next/navigation";
import { Suspense, useLayoutEffect, useState, type ReactNode } from "react";
import { DialogCloseButton, Sheet } from "@/components/ui/dialog";
import { AdminBrand } from "./brand";
import { SidebarNav } from "./sidebar-nav";
import { SidebarToggle } from "./sidebar-toggle";
import { Topbar } from "./topbar";

const LIST_ROUTES = new Set([
  "/admin/projects",
  "/admin/project-categories",
  "/admin/blogs",
  "/admin/blog-categories",
  "/admin/media",
  "/admin/messages",
  "/admin/users",
  "/admin/audit-log",
]);

/** As tall as the top bar and with the same line under it, so the two meet. */
function BrandRow() {
  return (
    <div className="h-16 shrink-0 border-b border-border">
      <AdminBrand className="h-full" />
    </div>
  );
}

function AdminScrollSync() {
  const pathname = usePathname();
  const isList = LIST_ROUTES.has(pathname);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isList) root.dataset.adminList = "true";
    else delete root.dataset.adminList;
    return () => {
      delete root.dataset.adminList;
    };
  }, [isList]);

  return null;
}

/**
 * The dashboard shell: fixed sidebar (collapsible from `lg`, the handle at its
 * top and the signed-in user at its bottom), a drawer on phones and tablets, a
 * sticky top bar, and the page. It holds no request data, so it is prerendered:
 * the collapsed choice is an attribute on <html> (see sidebar-state.ts) and
 * `userMenu` is the streamed user block the layout passes in.
 */
export function AdminFrame({
  userMenu,
  children,
}: {
  userMenu: ReactNode;
  children: ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-dvh">
      <Suspense fallback={null}>
        <AdminScrollSync />
      </Suspense>
      <a
        href="#main"
        className="fixed top-3 left-3 z-[100] -translate-y-24 rounded-full bg-gradient-button px-5 py-3 text-sm font-semibold text-primary-foreground shadow-button transition-transform focus-visible:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Skip to content
      </a>

      <aside
        id="admin-sidebar"
        className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card-solid transition-[width] duration-300 ease-out-expo lg:flex rail:w-[4.5rem]"
      >
        <BrandRow />
        <SidebarToggle />
        {/* Only the menu scrolls. In the rail its box reaches past the edge (and
            lets clicks through), so the icons' tooltips aren't cut off. */}
        <div className="pointer-events-none min-h-0 flex-1 overflow-y-auto *:pointer-events-auto rail:-mr-52 rail:[scrollbar-width:none] rail:pr-52">
          <SidebarNav />
        </div>
        {userMenu}
      </aside>

      <Sheet
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Navigation"
        side="left"
        hideHeader
      >
        <div className="relative flex h-full flex-col">
          <DialogCloseButton
            label="Close navigation"
            className="absolute top-3.5 right-3 size-9"
            onClose={() => {
              setDrawerOpen(false);
            }}
          />
          <BrandRow />
          <div className="min-h-0 flex-1 overflow-y-auto">
            <SidebarNav
              onNavigate={() => {
                setDrawerOpen(false);
              }}
            />
          </div>
          {userMenu}
        </div>
      </Sheet>

      <div className="flex min-h-dvh flex-col transition-[padding] duration-300 ease-out-expo lg:pl-64 lg:rail:pl-[4.5rem] admin-list:h-dvh admin-list:overflow-hidden">
        <Topbar
          onOpenMenu={() => {
            setDrawerOpen(true);
          }}
        />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col px-4 py-5 outline-none sm:px-5 sm:py-6 lg:px-6 admin-list:min-h-0"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
