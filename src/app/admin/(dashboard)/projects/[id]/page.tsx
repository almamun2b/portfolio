import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FreshOnVisit } from "@/components/admin/fresh-on-visit";
import { ButtonLink } from "@/components/ui/button-link";
import { PageHeader } from "@/components/ui/page-header";
import { projectHref } from "@/lib/routes";
import { TECH_IDS } from "@/lib/tech-ids";
import { getTech } from "@/lib/tech";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listAllProjectCategories } from "@/server/modules/project-categories/project-categories.service";
import { getProjectById } from "@/server/modules/projects/projects.service";
import { ExternalLink } from "lucide-react";
import { ProjectForm } from "../_components/project-form";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({
  params,
}: PageProps<"/admin/projects/[id]">) {
  await requireAccess("projects");
  const { id } = await params;
  const [project, categories] = await Promise.all([
    getProjectById(id),
    listAllProjectCategories(),
  ]);
  if (!project) notFound();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/admin/projects", label: "Back to projects" }}
        title={project.title}
        description={`/projects/${project.slug}`}
        actions={
          project.status === "PUBLISHED" ? (
            <ButtonLink
              href={projectHref(project.slug)}
              variant="outline"
              external
            >
              <ExternalLink aria-hidden="true" /> View on site
            </ButtonLink>
          ) : undefined
        }
      />
      <FreshOnVisit>
        <ProjectForm
          project={project}
          categories={categories.map((c) => ({ value: c.id, label: c.name }))}
          techOptions={TECH_IDS.map((tid) => ({
            value: tid,
            label: getTech(tid).label,
          }))}
        />
      </FreshOnVisit>
    </div>
  );
}
