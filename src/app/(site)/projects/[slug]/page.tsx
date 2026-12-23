import { slugParams } from "@/lib/static-params";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout/container";
import { breadcrumbJsonLd, projectJsonLd, serializeJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/metadata";
import { projectHref } from "@/lib/routes";
import { getProjectCategories } from "@/server/modules/content/categories.service";
import {
  getAdjacentProjects,
  getProjectBySlug,
  getProjectSlugs,
} from "@/server/modules/content/projects.service";
import { CaseStudyBody } from "./_components/case-study-body";
import { CaseStudyHeader } from "./_components/case-study-header";
import { ProjectGallery } from "./_components/project-gallery";
import { ProjectPager } from "./_components/project-pager";

// Unknown slugs render on request and fall through to notFound() below.
export async function generateStaticParams() {
  const slugs = await getProjectSlugs();
  return slugParams(slugs);
}

export async function generateMetadata({
  params,
}: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  // A real 404 status for unknown or unpublished slugs, decided before the
  // page body streams.
  if (!project) notFound();
  return pageMetadata({
    title: project.title,
    description: `${project.tagline} ${project.role}.`,
    path: projectHref(project.slug),
    type: "article",
  });
}

// The whole page is static HTML. The body is not behind <Suspense>: React
// sends a boundary's content hidden and shows it with a script, so on a reload
// the article would vanish and come back. A slug published after the build is
// rendered in full on its first visit (`ensureStatic`), then kept. Links to it
// ask for the whole page ahead of the click (`prefetch`), so opening it is
// still immediate; `instant = false` says there is no shell to show first.
export const ensureStatic = "navigation";
export const instant = false;

export default async function ProjectPage({
  params,
}: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();
  const { previous, next } = await getAdjacentProjects(slug);
  const categories = await getProjectCategories();

  return (
    <article aria-labelledby="page-title">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([
            projectJsonLd(project),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Projects", path: "/projects" },
              { name: project.title, path: projectHref(project.slug) },
            ]),
          ]),
        }}
      />
      <CaseStudyHeader project={project} categories={categories} />
      <Container className="flex flex-col gap-16 pb-12 sm:gap-20">
        <ProjectGallery project={project} />
        <CaseStudyBody project={project} />
        <ProjectPager previous={previous} next={next} />
      </Container>
    </article>
  );
}
