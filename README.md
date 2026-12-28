# my-portfolio

The personal portfolio of **Md Abdul Mamun**, full-stack software engineer: **Next.js 16 · React 19 · Tailwind v4**, prerendered from **PostgreSQL (Prisma 7)** through cached server reads, with an admin CMS for projects, blog posts, project categories, blog categories, contact messages, and site settings.

- **Pages:** one-page home (hero, stack, about, services, selected work, experience, process), `/about`, `/projects` (filter with `?category=`), `/projects/[slug]` case studies with screenshot galleries, `/blog` (filter with `?category=`, pages with `?page=`; each reader sees posts in Bengali or English), `/blog/[slug]` and `/bn/blog/[slug]`, `/contact`, `/privacy-policy`, `/terms-and-conditions`.
- **Look:** a dark night field with two-colour gradients (active palette violet → indigo; every saved palette is in [src/styles/color-systems](src/styles/color-systems/README.md)), glass surfaces, a moving background chosen in the admin, and a light theme behind the toggle. See [DESIGN.md](DESIGN.md).
- **Components:** hand-built primitives in `src/components/ui` (Button, ButtonLink, Badge, Card, Dialog, Sheet, Lightbox, Tabs, Accordion, Tooltip, form fields, Marquee, Timeline, StatCounter, Typewriter); no component library.
- **Content:** `src/content/*.ts` read through `src/server/modules/content/*`, so moving to the database changes one file per domain.
- **Blog posts:** written in both languages as files in [`content/blog`](content/blog/README.md); `pnpm blog` previews them and copies one into the admin editor.
- **Screenshots:** `pnpm screenshots [slug…]` captures live projects with Playwright into `public/projects/`; `pnpm screenshots slug=http://localhost:3006` captures a project from a local server instead.

## Quick start

Requirements: Node.js 22.22.1+ (`.nvmrc` pins 24), pnpm 11, and a PostgreSQL server. Development uses a local PostgreSQL database.

```bash
pnpm install                # also generates the Prisma client (postinstall)
createdb -U postgres next_app_prisma   # a local development database for this project
cp .env.example .env        # set DATABASE_URL, AUTH_SECRET (openssl rand -base64 48), SEED_ADMIN_*
pnpm db:migrate             # apply migrations (enables the citext extension)
pnpm db:seed                # create the default admin (see "Admin console")
pnpm dev                    # http://localhost:3000
```

> Give this project its own database. `pnpm db:migrate` refuses to run against a database whose migration history came from another project, and resolving that requires a reset that deletes its data.

## Admin console

`/admin` is a private, noindex console for managing the site: Auth.js sign-in (email and password, roles **Admin** and **Editor**: an editor manages the content and the inbox, but not users, the audit log or file storage), user management (add, edit, disable, delete, set or change password), an audit log, and the CMS: Projects, Project categories, Blogs (a rich-text editor, both languages of a post on one page), Blog categories, Messages (the contact-form inbox), Assistant (what visitors asked it, for admins), and Settings (profile, social links, the site's moving background, and the assistant). Professions is still a "Coming soon" page.

1. Set `DATABASE_URL`, `AUTH_SECRET`, and (optionally) `SEED_ADMIN_EMAIL` / `SEED_ADMIN_NAME` / `SEED_ADMIN_PASSWORD` in `.env`.
2. `pnpm db:migrate && pnpm db:seed` creates the default admin once and fills the database with the site content from `src/content` (project categories, projects with their screenshots, profile and social links). The content seed only creates what is missing, so it never overwrites edits made in the admin; `SEED_ADMIN_PASSWORD` (minimum 6 characters) is required for that first seed. Re-running the seed never changes an existing admin (`SEED_ADMIN_RESET=true` resets the password, which again requires `SEED_ADMIN_PASSWORD`).
3. Sign in at `/admin/sign-in` and change the password from **Account**.

Sessions end after 12 hours, or after 60 minutes without activity, and can be revoked from the Account and user pages. Sign-in is rate limited. In production set `AUTH_SECRET`, `DATABASE_URL`, and `AUTH_TRUST_HOST=true` behind a proxy such as Vercel. `DATABASE_URL_UNPOOLED` is optional and is used by Prisma CLI commands for direct, non-pooled database connections. The public site needs `DATABASE_URL` at build time (see Deployment), because its pages are prerendered from the database. How the module is built, and how to add the next one: [ARCHITECTURE.md §4 and §14](ARCHITECTURE.md#14-admin-modules).

## Scripts

| Script                         | What it does                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`                     | Dev server (Turbopack)                                                                                                                                 |
| `pnpm build` / `pnpm start`    | Generate the Prisma client, then a standalone production build (static assets copied in) / run `.next/standalone/server.js`                            |
| `pnpm typecheck`               | Generate route types (`next typegen`), then `tsc --noEmit`                                                                                             |
| `pnpm lint` / `lint:fix`       | ESLint (Next.js + typescript-eslint strict, type-aware)                                                                                                |
| `pnpm format` / `format:check` | Format with Prettier / check formatting (CI)                                                                                                           |
| `pnpm test`                    | Vitest unit and content tests (`tests/unit`)                                                                                                           |
| `pnpm test:assistant`          | The assistant's index, search and answers in a real Postgres, with stand-in models; makes and drops its own databases on the server of `DATABASE_URL`  |
| `pnpm assistant:eval`          | The real models answer the exam in `tests/assistant/questions.ts`; needs a key saved in Settings → AI models, takes about 10 minutes on the free quota |
| `pnpm test:e2e`                | Playwright + axe tests; build first or use `E2E_BASE_URL`. Admin tests need both `E2E_ADMIN_*` vars and skip if unset                                  |
| `pnpm lighthouse`              | Lighthouse on five public pages against the minimum scores in `lighthouserc.json`; build first                                                         |
| `pnpm db:generate`             | Generate the Prisma client (`pnpm install` does it; rerun after every schema change, then restart the editor's TS and ESLint servers)                  |
| `pnpm db:migrate`              | Create and apply a migration in development                                                                                                            |
| `pnpm db:push`                 | Push the schema without a migration (prototyping only)                                                                                                 |
| `pnpm db:seed`                 | Run `prisma/seed.ts` (creates the default admin)                                                                                                       |
| `pnpm db:deploy`               | Apply pending migrations (the build does it too)                                                                                                       |
| `pnpm db:studio`               | Browse the database                                                                                                                                    |

## Project layout

```
prisma/schema/        Prisma schema (multi-file)
prisma/migrations/    SQL migrations (committed)
prisma/seed.ts        Seed script
prisma.config.ts      Prisma 7 config (schema path, datasource URL, seed command)
src/app/              Next.js App Router (globals.css holds the Tailwind v4 design tokens)
src/components/       Shared components: ui/ primitives, forms/ (ActionForm, fields, submit button), admin/ (shell, nav registry)
src/env.ts            Zod-validated environment (the only reader of process.env)
src/server/core/     Shared server infrastructure: db, AppError + error normalizer, QueryBuilder (query-builder-prisma), cache tags, action/route wrappers
src/server/modules/  One folder per domain (auth, users, sessions, account, audit, dashboard, health, content): model, service, controller, actions
src/app/api/         JSON API (Route Handlers that re-export module controllers); see ARCHITECTURE.md › HTTP API
src/app/admin/        The admin console (routes, per-route _components)
scripts/              Build helpers
src/generated/prisma  Generated Prisma client (gitignored)
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full target structure, layering rules, and the design of each area.

## Environment variables

See [`.env.example`](.env.example). `DATABASE_URL` is required to build and run the site because public pages are prerendered from Postgres. `AUTH_SECRET` is required for `/admin`; in production, also set `SITE_URL` to the canonical HTTPS origin and `AUTH_TRUST_HOST=true` behind a trusted proxy. `DATABASE_URL_UNPOOLED` is optional; when set, Prisma CLI operations and `pnpm db:seed` use its direct, non-pooled connection, falling back to `DATABASE_URL` otherwise. Seed credentials are needed only when creating or resetting the first admin, and E2E/capture variables are optional tooling settings. Let Next.js manage `NODE_ENV`; do not set it in `.env`. The full list is in [ARCHITECTURE.md §13](ARCHITECTURE.md#13-environments-and-deployment).

### Assistant

Optional, and set up in the admin, not in the environment: save an API key in **Settings → AI models** (OpenAI, Anthropic, Google, DeepSeek, Qwen, Groq or OpenRouter; Google, Groq and OpenRouter have free models), choose the main model and up to two backups, press **Test**, then turn the assistant on in **Settings → Assistant**. A Google key is worth having with any model, because the search by meaning needs it. Keys are encrypted with `AUTH_SECRET`. `CRON_SECRET` lets the daily update in. The database should allow the `vector` extension (pgvector); without it everything works, but the search goes by words only. On a free plan a company may use the questions to improve its products (the privacy page says so, and names the companies in use).

### Media storage

An admin chooses where new uploads go in **Settings → File storage**; until then `MEDIA_DRIVER`, or the default below, decides. Only stores whose keys are in the environment can be chosen. Each file remembers its own store, so old files keep working after a change, as long as that store stays set up. Addresses are always this site's own `/media/…`.

| `MEDIA_DRIVER` | Default         | Needs                                                                          |
| -------------- | --------------- | ------------------------------------------------------------------------------ |
| `disk`         | everywhere else | nothing; `MEDIA_LOCAL_DIR` (default `media/`) sets the folder                  |
| `vercel-blob`  | on Vercel       | one Blob store created as **Private**; off Vercel also `BLOB_READ_WRITE_TOKEN` |
| `cloudinary`   |                 | `CLOUDINARY_URL`                                                               |

One store keeps both kinds of file: public files open for everyone, private ones for a signed-in admin only. In a cloud store they go to `<MEDIA_PREFIX>/public` and `<MEDIA_PREFIX>/private` (at the top of the store when it is unset); projects that share a store each need their own name. The **Sync** button there brings over the files you already have, a few per request while the page is open. For a store the site can't reach, or a big library, run:

```bash
pnpm media:copy --from disk --to vercel-blob
```

A file's row points to the new store once all of it has arrived. Nothing is deleted from the old store, and it can be run again. `pnpm test:storage` checks the real Blob store and Cloudinary account in `.env`.

## Deployment

`pnpm build` produces a standalone Node server in `.next/standalone` and copies `.next/static` (and `public/`, if present) into it. `pnpm start` runs that server.

`pnpm build` runs `prisma generate` because `src/generated/` is gitignored, then runs `prisma migrate deploy` before `next build`. This applies pending migrations on every build, including local builds and Vercel previews. Point `DATABASE_URL_UNPOOLED` at the intended database for that environment; never let a preview build migrate the production database. Public pages are prerendered from Postgres, so `DATABASE_URL` must point to a migrated, seeded database and is also used by the running app. Set `DATABASE_URL_UNPOOLED` to the provider's direct, non-pooled connection for migrations and seeding; if the provider gives only one connection string, it can be used for both. Seed a new database once with `pnpm db:seed` after migrations. `AUTH_SECRET` is only needed at runtime for `/admin`. After deploy, an admin save refreshes the affected pages through cache tags, with no rebuild.

**Vercel:** [docs/VERCEL-SETUP.md](docs/VERCEL-SETUP.md) is the step-by-step setup guide (in Bengali): which variables to set, where their values come from, database, media storage, moving to Cloudinary or a VPS, first admin, and troubleshooting. The live site deploys from `main` to `portfolio-mamun.vercel.app`. Vercel's default Build Command (`pnpm build`) generates Prisma Client and applies pending migrations on every deployment, including previews; no custom Build Command is needed. Configure `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, and `SITE_URL` for each Vercel environment: use the pooled URL for `DATABASE_URL` and the matching direct URL for `DATABASE_URL_UNPOOLED` (Neon's integration sets both names), both pointing to that environment's database. Use a separate database for previews so their builds cannot migrate production. `SITE_URL` sets the canonical origin and secure auth-cookie behavior; if the site moves to a custom domain, update it accordingly. On Vercel the standalone output and its copy script are unused but harmless. Old URLs from the previous portfolio redirect through `next.config.ts`; after launch, submit `/sitemap.xml` in Search Console.

The standalone build can also run on any Node 22.22.1+ host.

The database must allow the `citext` extension. The build applies migrations but does not run the seed; run `pnpm db:seed` once for a new database.

## Documentation

| File                                                 | What it covers                                                                                           |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [README.md](README.md)                               | Overview, quick start, scripts, and deployment (this file)                                               |
| [PRODUCT.md](PRODUCT.md)                             | Product truth: who the template serves, its purpose, positioning, brand commitments, and principles      |
| [ARCHITECTURE.md](ARCHITECTURE.md)                   | System design: stack decisions, layering, auth, SEO, a11y, security, and the implementation status table |
| [DESIGN.md](DESIGN.md)                               | Design system: colour tokens, light/dark theming, typography, component conventions, and UI setup status |
| [AGENTS.md](AGENTS.md)                               | Commands, conventions, gotchas, and the definition of done for coding agents                             |
| [docs/AUDIT-2026-12-26.md](docs/AUDIT-2026-12-26.md) | The latest full audit: what was fixed, what is left, and scores before and after (in Bengali)            |
| [docs/VERCEL-SETUP.md](docs/VERCEL-SETUP.md)         | Setting up Vercel step by step, in Bengali                                                               |
| [docs/ASSISTANT-GUIDE.md](docs/ASSISTANT-GUIDE.md)   | How the AI assistant works and why, step by step, in Bengali                                             |
| [CLAUDE.md](CLAUDE.md)                               | Claude Code entry point (imports AGENTS.md, adds Claude-specific notes)                                  |
