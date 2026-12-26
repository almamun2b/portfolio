import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { PageHero } from "@/components/layout/page-hero";
import { ProjectCard } from "@/components/projects/project-card";
import {
  CategoryFilter,
  CategoryFilterNav,
} from "@/components/ui/category-filter";
import { pageMetadata } from "@/lib/metadata";
import { getProjectCategories } from "@/server/modules/content/categories.service";
import {
  getProjectCounts,
  getProjects,
} from "@/server/modules/content/projects.service";

const LIST_ID = "project-list";

export const metadata = pageMetadata({
  title: "Projects",
  description:
    "Full-stack apps, Shopify apps, automation pipelines, and frontend work by Md Abdul Mamun, with screenshots and case studies.",
  path: "/projects",
});

// Checked in dev: opening this page never waits (see (site)/layout.tsx).
export const instant = true;

export default async function ProjectsPage() {
  const [projects, counts, categories] = await Promise.all([
    getProjects(),
    getProjectCounts(),
    getProjectCategories(),
  ]);
  const filterCounts = { all: counts.total, ...counts.byCategory };
  const filterBase = {
    listId: LIST_ID,
    basePath: "/projects",
    param: "category",
    navLabel: "Filter projects by category",
    allLabel: "All",
    noun: { singular: "project", plural: "projects" },
    counts: filterCounts,
    categories,
  };
  return (
    <>
      <PageHero
        path="projects"
        name="Projects"
        title="Things I've"
        highlight="built"
        description={`${String(counts.total)} projects: production systems from my work at Xubitar and Devxhub (client work anonymized), and personal full-stack apps you can open and try. ${String(counts.live)} have a live demo.`}
      />
      <Container className="pb-12">
        <div className="flex flex-col gap-8">
          {/* The filter reads ?category=, so it renders on the client; its
              fallback is the same nav with "All" selected. */}
          <Suspense
            fallback={<CategoryFilterNav {...filterBase} active="all" />}
          >
            <CategoryFilter {...filterBase} />
          </Suspense>
          {/* Rendered once, on the server: every card is in the static HTML.
              The filter hides cards with CSS through data-filter. */}
          <ul
            id={LIST_ID}
            data-filter="all"
            className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3"
          >
            {projects.map((project, index) => (
              <li
                key={project.slug}
                data-categories={project.categories.join(" ")}
              >
                <ProjectCard
                  project={project}
                  headingLevel={2}
                  priority={index === 0}
                  inView={index < 3}
                  className="h-full"
                />
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </>
  );
}
