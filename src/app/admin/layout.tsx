import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LeaveDialog } from "@/components/forms/leave-dialog";
import { Toaster } from "@/components/ui/toast";

// Everything under /admin is private: never indexed, never in the sitemap.
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
      <LeaveDialog />
    </>
  );
}
