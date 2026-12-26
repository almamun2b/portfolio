import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import type { SearchParamsInput } from "@/lib/url-state";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { ButtonsSection } from "../_components/buttons-section";
import { ContentSection } from "../_components/content-section";
import { DataSection } from "../_components/data-section";
import { DatesSection } from "../_components/dates-section";
import { EditorSection } from "../_components/editor-section";
import { FormsSection } from "../_components/forms-section";
import { KitNav } from "../_components/kit";
import { LoadingSection } from "../_components/loading-section";
import { OverlaysSection } from "../_components/overlays-section";
import { KIT_SECTIONS, type KitSlug } from "../_components/sections";
import { UploadsSection } from "../_components/uploads-section";

const find = (slug: string) => KIT_SECTIONS.find((s) => s.slug === slug);

export async function generateMetadata({
  params,
}: PageProps<"/admin/ui-kit/[section]">): Promise<Metadata> {
  const section = find((await params).section);
  return { title: section ? `${section.label} · UI kit` : "UI kit" };
}

function body(slug: KitSlug, query: SearchParamsInput) {
  switch (slug) {
    case "buttons":
      return <ButtonsSection />;
    case "loading":
      return <LoadingSection />;
    case "forms":
      return <FormsSection />;
    case "uploads":
      return <UploadsSection />;
    case "dates":
      return <DatesSection />;
    case "overlays":
      return <OverlaysSection />;
    case "data":
      return <DataSection searchParams={query} />;
    case "content":
      return <ContentSection />;
    case "editor":
      return <EditorSection />;
  }
}

export default async function UiKitSectionPage({
  params,
  searchParams,
}: PageProps<"/admin/ui-kit/[section]">) {
  await requireAccess("uiKit");
  const section = find((await params).section);
  if (!section) notFound();
  return (
    <div className="flex flex-col gap-7">
      <PageHeader title={section.label} description={section.description} />
      <KitNav current={section.slug} />
      <div className="flex flex-col gap-9">
        {body(section.slug, await searchParams)}
      </div>
    </div>
  );
}
