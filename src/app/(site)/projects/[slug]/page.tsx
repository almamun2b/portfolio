import { slugParams } from "@/lib/static-params";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Container } from "@/components/layout/container";
import { breadcrumbJsonLd, projectJsonLd, serializeJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/metadata";
import { projectHref } from "@/lib/routes";
import { getProjectCategories } from "@/server/modules/content/categories.service";
import {
  getAdjacentProjects,
  getProjectBySlug,
  getProjectDates,
  getProjectSlugs,
} from "@/server/modules/content/projects.service";
import { getMovedSlug } from "@/server/modules/content/slug-redirects";
import { CaseStudyBody } from "./_components/case-study-body";
import { CaseStudyHeader } from "./_components/case-study-header";
import { ProjectGallery } from "./_components/project-gallery";
import { ProjectPager } from "./_components/project-pager";

// Unknown slugs render on request and fall through to notFound() below.
export async function generateStaticParams() {
  const slugs = await getProjectSlugs();
  return slugParams(slugs);
}

/**
 * The published project. An old address of one leads to its present one, and an
 * unknown or unpublished slug is a real 404; generateMetadata decides both
 * before the page body streams.
 */
async function requireProject(slug: string) {
  const project = await getProjectBySlug(slug);
  if (project) return project;
  const moved = await getMovedSlug("PROJECT", slug);
  if (moved && (await getProjectBySlug(moved)))
    permanentRedirect(projectHref(moved));
  notFound();
}

const datesOf = async (slug: string) =>
  (await getProjectDates()).find((project) => project.slug === slug);

export async function generateMetadata({
  params,
}: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = await requireProject(slug);
  const dates = await datesOf(slug);
  return pageMetadata({
    title: project.title,
    description: `${project.tagline} ${project.role}.`,
    path: projectHref(project.slug),
    ...(dates ? { article: dates } : {}),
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
  const project = await requireProject(slug);
  const { previous, next } = await getAdjacentProjects(slug);
  const categories = await getProjectCategories();
  const dates = await datesOf(slug);

  return (
    <article aria-labelledby="page-title">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([
            projectJsonLd(project, dates),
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
