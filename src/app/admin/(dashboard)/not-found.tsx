import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Not found" };

/** For a record that was deleted, or an address with a wrong id. The menu stays in place. */
export default function AdminNotFound() {
  return (
    <Card>
      <EmptyState
        icon={SearchX}
        title="This page doesn't exist"
        heading="h1"
        description="It may have been deleted, or the address is wrong."
        action={<ButtonLink href="/admin">Back to dashboard</ButtonLink>}
      />
    </Card>
  );
}
