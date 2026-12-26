import type { Metadata } from "next";
import { FreshOnVisit } from "@/components/admin/fresh-on-visit";
import { PageHeader } from "@/components/ui/page-header";
import { TECH_IDS } from "@/lib/tech-ids";
import { getTech } from "@/lib/tech";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listAllProjectCategories } from "@/server/modules/project-categories/project-categories.service";
import { ProjectForm } from "../_components/project-form";

export const metadata: Metadata = { title: "Add project" };

export default async function NewProjectPage() {
  await requireAccess("projects");
  const categories = await listAllProjectCategories();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/admin/projects", label: "Back to projects" }}
        title="Add project"
        description="Save it as a draft first, then publish when the case study reads well."
      />
      <FreshOnVisit>
        <ProjectForm
          categories={categories.map((c) => ({ value: c.id, label: c.name }))}
          techOptions={TECH_IDS.map((id) => ({
            value: id,
            label: getTech(id).label,
          }))}
        />
      </FreshOnVisit>
    </div>
  );
}
