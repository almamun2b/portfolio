import { ArrowUpRight } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { KIT_SECTIONS } from "./_components/sections";

export const metadata: Metadata = { title: "UI kit" };

export default async function UiKitPage() {
  await requireAdmin();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="UI kit"
        description="Every building block of the site and this admin, with its variants, sizes and states. Nothing here saves anything."
      />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {KIT_SECTIONS.map((section) => (
          <li key={section.slug}>
            <Link
              href={`/admin/ui-kit/${section.slug}` as Route}
              className="group flex h-full items-start gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:border-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-2xl border border-border-strong bg-gradient-tile text-primary-strong"
              >
                <section.icon className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-semibold">{section.label}</span>
                <span className="text-sm text-muted-foreground">
                  {section.description}
                </span>
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
