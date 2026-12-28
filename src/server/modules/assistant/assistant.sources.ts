import "server-only";
import {
  CONTEXT_LABELS,
  CONTRIBUTION_LABELS,
  type ProjectContext,
  type ProjectContribution,
} from "@/lib/content-labels";
import { formatMonth, formatRange, yearsSince } from "@/lib/dates";
import { POST_LANGUAGE, postHref } from "@/lib/post-language";
import { RESUME_HREF } from "@/lib/resume";
import { withHeadingIds } from "@/lib/rich-text/headings";
import { projectHref } from "@/lib/routes";
import type { Profile, Social } from "@/lib/schemas/content";
import { getTechs, type TechId } from "@/lib/tech";
import {
  getEducation,
  getExperience,
  getFaq,
  getProcessSteps,
  getServices,
  getSkillGroups,
} from "../content/profile.service";
import * as posts from "../posts/posts.repository";
import { parseLinks } from "../projects/projects.model";
import * as projects from "../projects/projects.repository";
import { readProfile, readSocials } from "../settings/settings.model";
import { htmlToBlocks } from "./html-to-blocks";
import type { Section } from "./split";

// Everything the assistant may know: what a visitor can read on the site, and
// nothing else. Drafts, messages, users and settings have no way in here.
//
// Read straight from the database, not through the pages' cached getters: this
// runs just after a change, when a cache may still hold the text before it.

export interface SourceDocument {
  id: string;
  /** Facts about the owner and articles are searched apart. */
  kind: "fact" | "post";
  language: "en" | "bn" | null;
  title: string;
  url: string;
  sections: Section[];
}

/** The document every question gets: who this site is about. */
export const PROFILE_ID = "profile";

const bullets = (lines: readonly string[]) =>
  lines.map((line) => `- ${line}`).join("\n");
/** "Mar 2022 – Feb 2026 (4 yrs)" */
const period = (start: string, end?: string) => {
  const { label, duration } = formatRange(start, end);
  return `${label} (${duration})`;
};
const names = (ids: readonly TechId[]) =>
  getTechs(ids)
    .map((tech) => tech.label)
    .join(", ");

const fact = (
  id: string,
  title: string,
  url: string,
  parts: { title?: string; url?: string; blocks: string[] }[],
): SourceDocument => ({
  id,
  kind: "fact",
  language: "en",
  title,
  url,
  sections: parts.map((part) => ({
    heading: part.title ? `${title} > ${part.title}` : title,
    url: part.url ?? url,
    blocks: part.blocks,
  })),
});

function profileFacts(profile: Profile, socials: Social[]): SourceDocument[] {
  const { name, availability } = profile;
  const years = yearsSince(profile.careerStart);
  const languages = profile.languages.map((l) => `${l.name} (${l.level})`);
  return [
    fact(PROFILE_ID, `About ${name}`, "/about", [
      {
        blocks: [
          [
            `Name: ${name}`,
            `Works as: ${profile.role} (also ${profile.roles.filter((r) => r !== profile.role).join(", ")})`,
            `Professional experience: over ${years} years, since ${formatMonth(profile.careerStart)}`,
            `Lives in: ${profile.location}. Time zone: ${profile.timezone}`,
            `Languages: ${languages.join(", ")}`,
            `Available for work: ${availability.open ? "yes" : "not now"}. ${availability.label}. ${availability.detail}`,
            `Main technologies: ${names(profile.primaryStack)}`,
          ].join("\n"),
          profile.pitch,
        ],
      },
      {
        title: "In their own words",
        blocks: profile.about.map((p) =>
          p.replaceAll("{years}", String(years)),
        ),
      },
    ]),
    fact("contact", `How to contact ${name}`, "/contact", [
      {
        blocks: [
          [
            `Email: ${profile.email}`,
            `Phone: ${profile.phone.display}`,
            `WhatsApp: +${profile.whatsapp}`,
            ...socials
              .filter((s) => s.id !== "email")
              .map((s) => `${s.label}: ${s.href}`),
            "Contact form: on the contact page of this site",
            `CV (résumé) as a PDF: the Download CV button, ${RESUME_HREF}`,
          ].join("\n"),
        ],
      },
    ]),
  ];
}

async function careerFacts(): Promise<SourceDocument[]> {
  const [jobs, schools, services, skills, steps, faq] = await Promise.all([
    getExperience(),
    getEducation(),
    getServices(),
    getSkillGroups(),
    getProcessSteps(),
    getFaq(),
  ]);
  return [
    fact("experience", "Work experience", "/about#experience", [
      {
        title: "All jobs, newest first",
        blocks: [
          bullets(
            jobs.map(
              (job) =>
                `${job.role} at ${job.company}, ${period(job.start, job.end)}`,
            ),
          ),
        ],
      },
      ...jobs.map((job) => ({
        title: `${job.role} at ${job.company}`,
        blocks: [
          `${job.role} at ${job.company}, ${period(job.start, job.end)}${job.end ? "" : " (the job now)"}. ${job.summary}`,
          bullets(job.highlights),
          `Technologies used there: ${names(job.stack)}`,
        ],
      })),
    ]),
    fact("education", "Education: what was studied, and where", "/about", [
      {
        blocks: schools.map(
          (s) =>
            `${s.degree}, ${s.school}, ${s.place}, ${s.start} to ${s.end}. ${s.note}`,
        ),
      },
    ]),
    fact(
      "services",
      "Services: what can be hired for",
      "/#services",
      services.map((service) => ({
        title: service.title,
        blocks: [
          `${service.title}: ${service.tagline}. ${service.description}`,
          `Technologies: ${names(service.stack)}`,
        ],
      })),
    ),
    fact("skills", "Skills and technologies", "/about#skills", [
      {
        blocks: skills.map(
          (group) =>
            `${group.label} (${group.description}) ${group.items.map((i) => i.name).join(", ")}`,
        ),
      },
    ]),
    fact("process", "How a project is done, step by step", "/#process", [
      {
        blocks: [
          steps
            .map(
              (step, i) =>
                `${i + 1}. ${step.title}: ${step.description} Result: ${step.output}.`,
            )
            .join("\n"),
        ],
      },
    ]),
    fact(
      "faq",
      "Questions people ask first",
      "/contact",
      faq.map((item) => ({ title: item.question, blocks: [item.answer] })),
    ),
  ];
}

type ProjectRows = Awaited<ReturnType<typeof projects.findPublished>>;

function projectFacts(rows: ProjectRows): SourceDocument[] {
  const listed = rows.map(
    (row) =>
      `${row.title} (${CONTEXT_LABELS[row.context as ProjectContext]}, ${row.year}): ${row.tagline}`,
  );
  const overview = fact("projects", "All projects on this site", "/projects", [
    { blocks: [`There are ${rows.length} projects:`, bullets(listed)] },
  ]);
  return [
    ...(rows.length ? [overview] : []),
    ...rows.map((row) => {
      const url = projectHref(row.slug);
      const links = Object.entries({
        "Live site": parseLinks(row.links).live,
        "Source code": parseLinks(row.links).source,
        API: parseLinks(row.links).api,
        "Source code of the API": parseLinks(row.links).apiSource,
      }).flatMap(([label, href]) => (href ? [`${label}: ${href}`] : []));
      return fact(`project:${row.slug}`, `Project: ${row.title}`, url, [
        {
          blocks: [
            `${row.title}: ${row.tagline}`,
            row.summary,
            [
              `${CONTEXT_LABELS[row.context as ProjectContext]}, ${row.year}. Role: ${row.role} (${CONTRIBUTION_LABELS[row.contribution as ProjectContribution]})`,
              `Kind: ${row.projectCategories.map((c) => c.name).join(", ")}`,
              `Technologies: ${names(row.stack as TechId[])}`,
              ...links,
            ].join("\n"),
            "### The problem",
            row.problem,
            "### How it works",
            bullets(row.approach),
            ...(row.myPart.length
              ? [
                  "### What the owner of this site built in it",
                  bullets(row.myPart),
                ]
              : []),
            "### Outcome",
            bullets(row.outcomes),
          ],
        },
      ]);
    }),
  ];
}

type PostRows = Awaited<ReturnType<typeof posts.findPublishedInFull>>;

function toPost(row: PostRows[number]): SourceDocument {
  const url = postHref(row);
  const sections: Section[] = [
    { heading: row.title, url, blocks: [row.excerpt] },
  ];
  // The page gives its headings the same ids, so a source opens at the right place.
  for (const block of htmlToBlocks(withHeadingIds(row.body).html)) {
    const { heading } = block;
    if (heading && heading.level <= 2)
      sections.push({
        heading: `${row.title} > ${heading.title}`,
        url: heading.id ? `${url}#${heading.id}` : url,
        blocks: [],
      });
    else sections.at(-1)?.blocks.push(block.text);
  }
  return {
    id: `post:${row.slug}:${POST_LANGUAGE[row.language].tag}`,
    kind: "post",
    language: POST_LANGUAGE[row.language].tag,
    title: row.title,
    url,
    sections,
  };
}

const postList = (rows: PostRows): SourceDocument =>
  fact("posts", "All articles on the blog", "/blog", [
    {
      blocks: [
        bullets(
          rows.map(
            (row) =>
              `${row.title} (in ${POST_LANGUAGE[row.language].name}): ${row.excerpt}`,
          ),
        ),
      ],
    },
  ]);

/** Facts first: when the embedding quota runs out halfway, the articles wait. */
export async function collectDocuments(): Promise<SourceDocument[]> {
  const [profile, socials, career, projectRows, postRows] = await Promise.all([
    readProfile(),
    readSocials(),
    careerFacts(),
    projects.findPublished(),
    posts.findPublishedInFull(),
  ]);
  return [
    ...profileFacts(profile, socials),
    ...career,
    ...projectFacts(projectRows),
    ...(postRows.length ? [postList(postRows)] : []),
    ...postRows.map(toPost),
  ];
}
