# my-portfolio

The personal portfolio of **Md Abdul Mamun**, full-stack software engineer: **Next.js 16 · React 19 · Tailwind v4**, prerendered from **PostgreSQL (Prisma 7)** through cached server reads, with an admin CMS for projects, blog posts, categories, contact messages, and site settings.

- **Pages:** one-page home (hero, stack, about, services, selected work, experience, process), `/about`, `/projects` (filter with `?category=`), `/projects/[slug]` case studies with screenshot galleries, `/contact`, `/privacy-policy`, `/terms-and-conditions`.
- **Look:** the uniqtrix.com style: dark night field with two-colour gradients (active palette violet → indigo; every saved palette is in [src/styles/color-systems](src/styles/color-systems/README.md)), glass surfaces, a Three.js constellation background, and a light theme behind the toggle. See [DESIGN.md](DESIGN.md).
- **Components:** hand-built primitives in `src/components/ui` (Button, ButtonLink, Badge, Card, Dialog, Sheet, Lightbox, Tabs, Accordion, Tooltip, form fields, Marquee, Timeline, StatCounter, Typewriter); no component library.
- **Content:** `src/content/*.ts` read through `src/server/modules/content/*`, so moving to the database changes one file per domain.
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

`/admin` is a private, noindex console for managing the site: Auth.js sign-in (email and password, one **Admin** role), user management (add, edit, disable, delete, set or change password), an audit log, and the CMS: Projects, Blogs (with a rich-text editor), Categories, Messages (the contact-form inbox), and Settings (profile and social links). Professions is still a "Coming soon" page.

1. Set `DATABASE_URL`, `AUTH_SECRET`, and (optionally) `SEED_ADMIN_EMAIL` / `SEED_ADMIN_NAME` / `SEED_ADMIN_PASSWORD` in `.env`.
2. `pnpm db:migrate && pnpm db:seed` creates the default admin once and fills the database with the site content from `src/content` (categories, projects with their screenshots, profile and social links). The content seed only creates what is missing, so it never overwrites edits made in the admin; `SEED_ADMIN_PASSWORD` (minimum 8 characters) is required for that first seed. Re-running the seed never changes an existing admin (`SEED_ADMIN_RESET=true` resets the password, which again requires `SEED_ADMIN_PASSWORD`).
3. Sign in at `/admin/sign-in` and change the password from **Account**.

Sessions end after 12 hours, or after 60 minutes without activity, and can be revoked from the Account and user pages. Sign-in is rate limited. In production set `AUTH_SECRET`, `DATABASE_URL`, and `AUTH_TRUST_HOST=true` behind a proxy such as Vercel. `DIRECT_URL` is optional and is used by Prisma CLI commands for direct, non-pooled database connections. The public site needs `DATABASE_URL` at build time (see Deployment), because its pages are prerendered from the database. How the module is built, and how to add the next one: [ARCHITECTURE.md §4 and §14](ARCHITECTURE.md#14-admin-modules).

## Scripts

| Script                         | What it does                                                                                                                                                                                                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                     | Dev server (Turbopack)                                                                                                                                                                                                  |
| `pnpm build` / `pnpm start`    | Generate the Prisma client, then a standalone production build (static assets copied in) / run `.next/standalone/server.js`                                                                                             |
| `pnpm typecheck`               | Generate route types (`next typegen`), then `tsc --noEmit`                                                                                                                                                              |
| `pnpm lint` / `lint:fix`       | ESLint (Next.js + typescript-eslint strict, type-aware)                                                                                                                                                                 |
| `pnpm format` / `format:check` | Format with Prettier / check formatting (CI)                                                                                                                                                                            |
| `pnpm test`                    | Vitest unit and content tests (`tests/unit`)                                                                                                                                                                            |
| `pnpm test:e2e`                | Playwright + axe tests (`tests/e2e`) against the standalone build; run `pnpm build` first, or set `BASE_URL`. The admin specs also need `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` (a seeded admin) and skip without them |
| `pnpm db:generate`             | Generate the Prisma client (`pnpm install` does it; rerun after every schema change, then restart the editor's TS and ESLint servers)                                                                                   |
| `pnpm db:migrate`              | Create and apply a migration in development                                                                                                                                                                             |
| `pnpm db:push`                 | Push the schema without a migration (prototyping only)                                                                                                                                                                  |
| `pnpm db:seed`                 | Run `prisma/seed.ts` (creates the default admin)                                                                                                                                                                        |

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

See [`.env.example`](.env.example). `DATABASE_URL` is required to build and run the site (the pages are prerendered from the database); `AUTH_SECRET` is required for `/admin`. The full list of variables is in [ARCHITECTURE.md §13](ARCHITECTURE.md#13-environments-and-deployment).

## Deployment

`pnpm build` produces a standalone Node server in `.next/standalone` and copies `.next/static` (and `public/`, if present) into it. `pnpm start` runs that server.

`pnpm build` runs `prisma generate` first, because `src/generated/` is gitignored. The public pages are prerendered at build time from Postgres, so the build needs `DATABASE_URL` pointing at a database that has been migrated and seeded; `DATABASE_URL` is also used by the running app. Set `DIRECT_URL` to the provider's direct, non-pooled connection for `prisma migrate deploy`; if the provider gives only one connection string, use it for both. Run `pnpm exec prisma migrate deploy && pnpm db:seed` before the build. `AUTH_SECRET` is only needed at runtime for `/admin`. After deploy, an admin save refreshes the affected pages through cache tags, with no rebuild.

**Vercel (production):** the live site deploys from `main` to `portfolio-mamun.vercel.app`. Set `DATABASE_URL` and `DIRECT_URL` in the Vercel project's environment variables: use the pooled URL for `DATABASE_URL` and the direct URL for `DIRECT_URL`. Both must point to the same migrated, seeded database, and `DATABASE_URL` must be available to the build because Vercel prerenders public pages. On Vercel the standalone output and its copy script are unused but harmless. If the site moves to a custom domain, set `NEXT_PUBLIC_SITE_URL` for the **build** (it's inlined), or canonicals, the sitemap, and JSON-LD keep pointing at the old host. Old URLs from the previous portfolio redirect through `next.config.ts`; after launch, submit `/sitemap.xml` in Search Console.

The standalone build can also run on any Node 22.22.1+ host.

**Migrations** are not part of the deploy. Run `pnpm exec prisma migrate deploy` (and `pnpm db:seed` the first time) against the production database, from CI or a machine with dev dependencies installed (the `prisma` CLI is not in the standalone output), **before the build**, because the build reads it. The database must allow the `citext` extension.

## Documentation

| File                               | What it covers                                                                                           |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [README.md](README.md)             | Overview, quick start, scripts, and deployment (this file)                                               |
| [PRODUCT.md](PRODUCT.md)           | Product truth: who the template serves, its purpose, positioning, brand commitments, and principles      |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design: stack decisions, layering, auth, SEO, a11y, security, and the implementation status table |
| [DESIGN.md](DESIGN.md)             | Design system: colour tokens, light/dark theming, typography, component conventions, and UI setup status |
| [AGENTS.md](AGENTS.md)             | Commands, conventions, gotchas, and the definition of done for coding agents                             |
| [CLAUDE.md](CLAUDE.md)             | Claude Code entry point (imports AGENTS.md, adds Claude-specific notes)                                  |
