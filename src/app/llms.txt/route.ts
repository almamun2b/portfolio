import { feedHref } from "@/lib/feed";
import { POST_LANGUAGE, postHref } from "@/lib/post-language";
import { projectHref } from "@/lib/routes";
import { absoluteUrl, siteDescription } from "@/lib/site";
import { getPosts } from "@/server/modules/content/posts.service";
import {
  getCareerStats,
  getProfile,
} from "@/server/modules/content/profile.service";
import { getProjects } from "@/server/modules/content/projects.service";

// A map of the public pages in markdown, for AI agents (llmstxt.org). It says
// only what the pages themselves say.

const line = (title: string, path: string, text: string) =>
  `- [${title.replace(/[[\]]/g, "")}](${absoluteUrl(path)}): ${text.replace(/\s+/g, " ")}`;

export async function GET() {
  const [profile, { years }, projects, posts] = await Promise.all([
    getProfile(),
    getCareerStats(),
    getProjects(),
    getPosts(),
  ]);
  const text = [
    `# ${profile.name}`,
    `> ${siteDescription(years)}`,
    `Based in ${profile.location} (${profile.timezone}). ${profile.availability.label}. Contact: ${profile.email}.`,
    "## Pages",
    [
      line("Home", "/", "Summary, featured work, experience and services"),
      line("About", "/about", "Background, skills, education"),
      line("Projects", "/projects", "Every case study"),
      line("Blog", "/blog", "Articles in English and Bengali"),
      line("Contact", "/contact", "Contact form, email, phone, and an FAQ"),
      line("CV", profile.resume.href, "PDF"),
    ].join("\n"),
    "## Projects",
    projects
      .map((project) =>
        line(project.title, projectHref(project.slug), project.tagline),
      )
      .join("\n"),
    ...(posts.length > 0
      ? [
          "## Blog posts",
          posts
            .map((post) =>
              line(
                post.title,
                postHref(post),
                `${post.excerpt} (${POST_LANGUAGE[post.language].name})`,
              ),
            )
            .join("\n"),
          "## Optional",
          [
            line("RSS, English", feedHref("EN"), "New posts"),
            line("RSS, Bengali", feedHref("BN"), "New posts"),
          ].join("\n"),
        ]
      : []),
  ].join("\n\n");
  return new Response(`${text}\n`, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
