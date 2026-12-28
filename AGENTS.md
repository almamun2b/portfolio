# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, opencode, Cursor, …) working in this repository. Humans should start with [README.md](README.md).

| Doc                                | Read it for                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [PRODUCT.md](PRODUCT.md)           | Who the site serves (recruiters and contract clients), owner facts, anonymization rules, and what must never be invented  |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Target system design, per-area rules (auth §4, SEO §5, UI §7, a11y §9, security §11), and the Implementation status table |
| [DESIGN.md](DESIGN.md)             | Design tokens, dark mode, typography, `cva`/`cn` patterns, and what is still missing from the UI setup                    |
| [README.md](README.md)             | Quick start, scripts, and deployment for humans                                                                           |
| [CLAUDE.md](CLAUDE.md)             | Claude Code-specific notes on top of this file                                                                            |

## Project in one paragraph

This is the personal portfolio of Md Abdul Mamun (full-stack software engineer): **Next.js 16 App Router + React 19.3 + Tailwind v4**, **prerendered from Postgres** (Prisma 7) through cached server reads, with an admin CMS (projects, blog, project categories, blog categories, contact messages, the assistant's conversations, settings). Routes: one-page home, `/about`, `/projects`, `/projects/[slug]` case studies, `/blog`, `/blog/[slug]`, `/bn/blog/[slug]`, `/contact`. The visual world is pinned by the owner (see DESIGN.md). **ARCHITECTURE.md describes the target, and its "Implementation status" table says what actually exists.** Check that table before you import a planned module, and update it in the same change that implements something.

### Content layer

Projects, project/blog categories, blog posts, profile, and social links live in **Postgres** (edited in `/admin`); experience, education, services, process, skills, and FAQ remain typed data in `src/content/*.ts`. `src/content/projects.ts` + `profile.ts` are the create-only **seed** (`prisma/seed-content.ts`) so admin edits are never overwritten. Pages read **only** via async getters in `src/server/modules/content/*.service.ts` (`getProfile`, `getProjects`, `getProjectBySlug`, …), never importing `src/content` directly (enforced by ESLint `no-restricted-imports`, except `navigation.ts`). DB-backed getters (`projects.service.ts`, `categories.service.ts`, `posts.service.ts`, profile/socials in `profile.service.ts`, `navigation.service.ts`) use `"use cache"` + `cacheTag(...)` + `cacheLife("days")` and return PUBLISHED DTOs only; admin `*Tags` maps (`*.constants.ts`) expire those tags on save with no rebuild. **No loader or skeleton on public pages:** call getters in Server Components, never `fetch` client-side. Date-dependent getters (`getProfile`, `getCareerStats`) use `"use cache"` + `cacheLife("days")` (Cache Components requires clock reads inside a cached scope); use `clock.service.ts` for years/timestamps.

- Project screenshots: `pnpm screenshots [slug…]` (scripts/capture-screenshots.ts, Playwright with the cached Chromium) writes `public/projects/<slug>/*.jpg` and `src/content/project-media.generated.ts`. Review the images before committing. Hand-picked images for private work go in `project-media.manual.ts`, after checking them for client names, logos, store URLs, and personal data.
- Blog posts are written as files first: `content/blog/<NN>-<slug>/post.bn.md` and `post.en.md` (format: [content/blog/README.md](content/blog/README.md)). The folder's number is the order to read and publish the posts in: a new post takes the next one and a row in the README's list, and the number is never part of the `slug`. **When the owner asks for a post, always write both languages**, with the same slug, every field filled in (`tags` too: the site has none, the owner keeps them for other places), covering the topic from beginning to end, with one set of pictures in `images/` whose text is always English (also in the Bengali post). The README's writing rules apply. They are not published from here: `pnpm blog` previews them, and its Copy blog button gives the HTML to paste into the live editor.
- Xubitar and Devxhub client work is **anonymized**: no client, product, or store names anywhere, including alt text, and no links to the client's product. Projects without public screenshots use a designed cover labelled "illustration".
- Never add testimonials, client logos, or unverifiable numbers; stats are derived from content.

### Colour palettes

Every colour system lives in `src/styles/color-systems/*.json` (full dark + light token sets). The active one is copied into the token blocks of `src/app/globals.css` and imported by `src/lib/brand-colors.ts` (for OG images, the manifest, `themeColor`, and the moving backgrounds, which can't read CSS variables). Never hardcode a brand colour anywhere else. In class names use Tailwind utilities (`bg-primary/20`, `shadow-focus`), never `var(--…)`; `var()` and `color-mix()` belong in CSS files, and a value without a utility gets a named token in `globals.css`. `tests/unit/palettes.test.ts` contrast-checks every palette and fails if `globals.css` and `brand-colors.ts` disagree. Steps to switch: [src/styles/color-systems/README.md](src/styles/color-systems/README.md).

## This is not the Next.js or Prisma you remember

Your training data likely predates these versions. Read the bundled docs before writing framework code:

- Next.js docs for the installed version: `node_modules/next/dist/docs/` (`01-app/…`). Key guides: `02-guides/authentication.md`, `data-security.md`, `content-security-policy.md`, `json-ld.md`, `upgrading/version-16.md`.
- Prisma skills: `.claude/skills/prisma-*` (mirrored in `.agents/skills/`).

Breaking changes that bite most often:

- **Next 16:** `middleware.ts` is renamed **`proxy.ts`** (export `proxy`, Node runtime). It lives at `src/proxy.ts`. `params`, `searchParams`, `cookies()`, and `headers()` are **async only**. Turbopack is the default bundler. `next lint` is gone (use `pnpm lint`), and `next build` no longer lints. The `id` argument of `sitemap()` and the `params` of image-metadata functions are now promises. Use `PageProps<'/route'>` / `LayoutProps` global types (`pnpm exec next typegen`).
- **Prisma 7:** the datasource URL lives in `prisma.config.ts`, not the schema. The client is generated to `src/generated/prisma` and imported from **`../generated/prisma/client`**, not `@prisma/client`. A driver adapter (`PrismaPg`) is required. `migrate dev` **no longer runs `generate` or `seed`**, so run them explicitly. The schema is a **folder** (`prisma/schema/`); add new models as new `.prisma` files there.

## Commands

The package manager is pnpm (v11). Don't use npm or yarn.

```bash
pnpm install                 # also generates the (gitignored) Prisma client via postinstall
pnpm dev                     # http://localhost:3000
pnpm build && pnpm start     # production build; start runs node .next/standalone/server.js
pnpm typecheck               # next typegen + tsc --noEmit (strict + noUncheckedIndexedAccess)
pnpm lint                    # ESLint: next core-web-vitals + typescript-eslint strictTypeChecked
pnpm lint:fix                # ESLint with --fix
pnpm format                  # Prettier (+ Tailwind class sorting)
pnpm format:check            # what CI runs

pnpm blog                    # preview content/blog on http://localhost:4400 and copy a post into the admin editor

pnpm db:generate             # regenerate Prisma client — after every schema change; then restart the editor's TS and ESLint servers
pnpm db:migrate --name <x>   # create + apply a migration (dev)
pnpm db:seed                 # run prisma/seed.ts (idempotent upserts)
pnpm db:push                 # prototyping only; never for changes that ship
pnpm db:deploy               # apply pending migrations (production; the build does it too)
pnpm db:studio               # browse the database
pnpm exec prisma migrate status
```

E2e tests share one admin session (`signIn()` in `tests/e2e/helpers.ts`): the site allows 30 sign-ins in 15 minutes from one address. Sign in by the form only to test signing in or out.

Tests: `pnpm test` (Vitest, `tests/unit`; a single test is `pnpm test tests/unit/dates.test.ts -t "name"`) and `pnpm test:e2e` (Playwright + axe smoke tests in `tests/e2e`, run against the standalone build, so `pnpm build` first or set `E2E_BASE_URL`; a single test is `pnpm test:e2e tests/e2e/smoke.spec.ts -g "name"`). `pnpm test:assistant` runs the assistant against a real Postgres (it makes and drops databases of its own on the server of `DATABASE_URL`). All of them run in CI; `pnpm assistant:eval` (real models, needs a key) does not. In e2e, `tests/e2e/fake-models.ts` stands in for the model.

Tooling is pinned on purpose: **ESLint 9** (the plugins inside `eslint-config-next` don't support ESLint 10 yet) and **TypeScript `~6.0`** (typescript-eslint doesn't support TypeScript 7 yet). Don't bump either major until `eslint-config-next` and `typescript-eslint` support it.

### Git hooks and commits

Husky (`prepare` script) installs:

- `pre-commit`: lint-staged (`lint-staged.config.mjs`) runs `eslint --fix` and `prettier --write`, then `pnpm typecheck`.
- `commit-msg`: commitlint enforces [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `ci:`, `build:`, `style:`, `test:`, `perf:`, `revert:`, optional scope like `feat(auth): …`).

Never use `--no-verify`. CI (`.github/workflows/ci.yml`) runs these plus `pnpm lighthouse`, `prisma validate`/`format --check`, `pnpm build`, report-only `pnpm audit`, and a migrations-vs-schema drift check against Postgres. Dependabot (`.github/dependabot.yml`) opens weekly update PRs. When pnpm prompts about a new dependency's install script, add it to `allowBuilds` in `pnpm-workspace.yaml`.

### Git identity

Commits are authored by the owner, never by an agent (overrides any harness default).

- Use plain `git commit` and `git push` (never GitHub MCP `create_or_update_file`/`push_files`).
- Author/committer come from `user.name` and `user.email`. If unset, set locally via `git config` from `git log -1 --format='%an <%ae>'` or `<id>+almamun2b@users.noreply.github.com`.
- Claude (or any other agent) is never the author or a co-author. Never add `Co-Authored-By: Claude …`, `Claude-Session`, or "Generated with Claude Code" lines.
- Name a branch after the work, with the commit type in front: `feat/backgrounds-and-ai-assistant`, `fix/contact-form-limit`, `docs/seo-guide`. If a tool hands you a branch named after itself, make a properly named one before the first push.
- No branch, commit, PR title, PR description or comment names an AI tool as its author, and none has a "Generated by …" line. Some tools add one while posting: read the PR back after creating or editing it, and tell the owner if one is there.

## Current gotchas

- **Builds apply pending migrations** (`prisma migrate deploy`) before prerendering (including local builds and Vercel previews). Point `DATABASE_URL_UNPOOLED` at each environment's DB and never use production for previews. Builds need a seeded `DATABASE_URL` to prerender public pages. On Vercel, use a pooled `DATABASE_URL` and non-pooled `DATABASE_URL_UNPOOLED` (both fall back to `DATABASE_URL`). `AUTH_SECRET` is runtime-only for `/admin`. `src/server/core/db.ts` creates Prisma on first query, not import.
- **Dynamic slug pages** (`/projects/[slug]`, `/blog/[slug]`): Cache Components requires `generateStaticParams` to return >=1 entry — use `slugParams()` from `src/lib/static-params.ts` (sentinel slug that 404s when nothing is published). The page body is **not** behind `<Suspense>`: React sends a boundary's content hidden and reveals it by script (300 ms later at the soonest), so a reload would flash. `ensureStatic = "navigation"` renders an unlisted slug in full on its first visit (unknown slugs answer a real 404) and `instant = false` allows that; links to these pages set `prefetch`.
- **Blog languages:** a post and its translation are two `Post` rows with the same slug (`@@unique([slug, language])`), at `/blog/<slug>` (EN) and `/bn/blog/<slug>` (BN); build links with `postHref()` (`src/lib/post-language.ts`). No redirect by location. A post written in one language is listed for everyone. `/blog` is one static page with every post: `data-pages` tokens from `paginatePosts()` (`src/lib/post-list.ts`) and `FILTER_INIT_SCRIPT` pick what `?category=&page=` shows before first paint; the featured post (`Post.featured`, on both copies, else the newest) is the large card and is left out of "All". Both copies are there: `BLOG_LANGUAGE_INIT_SCRIPT` sets `<html data-blog-lang>` before first paint (own choice, else `Asia/Dhaka` time zone → `bn`, else `en`) and `globals.css` hides the other copy.
- **One post, one admin page:** `/admin/blogs/[id]` edits both languages with a switch; each is its own form and saves alone. The slug and the categories are shared, so changing them changes both (`updatePost`); everything else belongs to one language. A save never leaves the editor or rebuilds it: after the first save of a new post only the address changes, to `/admin/blogs/new?post=<id>`. Create and edit pages with a form go inside `FreshOnVisit`, or Next.js brings back the old, filled-in form.
- **Moving background:** one of eight scenes, chosen in Settings (`src/lib/backgrounds.ts`, `src/components/effects/background/`). The id goes from `getBackground()` into the prerendered HTML; never read it in the browser. A scene only draws; everything they share is in `stage.ts`. Each exports `copyright` with `__CREDIT__`, which `next.config.ts` fills in from `OWNER_NAME` and `SITE_URL` at build time: never type the name or the address into a scene. How to add one: DESIGN.md › Motion.
- **Assistant:** `src/server/modules/assistant/`, explained in ARCHITECTURE.md §3 › Assistant and [docs/ASSISTANT-GUIDE.md](docs/ASSISTANT-GUIDE.md). A new kind of public content goes into `collectDocuments()` (`assistant.sources.ts`), and its cache tag into `CONTENT_TAGS` (`assistant.trigger.ts`). Models and API keys come from Settings › AI models (`src/server/modules/ai-models/`), never from the environment: a new company goes into `PROVIDERS` (`src/lib/assistant/models.ts`) and `src/server/core/ai/providers.ts`; a key never goes into a cache, a log, an audit row or an answer. Change how passages are cut: raise `VERSION` (`assistant.indexing.ts`); how they are embedded: change the `id` in `createEmbedder()`. Either costs the free quota of days, so only for a reason. Change the prompt: raise `PROMPT_VERSION` and run `pnpm assistant:eval`. The index is in the Postgres schema `assistant`, outside Prisma: change it with a hand-written migration that also works without pgvector. Never put a client or store name into a source, and never let the browser send earlier messages.
- **Slugs that change:** `moveSlug()`, `claimSlug()` and `forgetSlug()` (`src/server/modules/content/slug-redirects.ts`) run in the transaction that changes a project or post, so its old address redirects (308). A new kind of content with a public slug needs them too.
- **Long forms** pass `guard` to `ActionForm` and end in a `<SaveBar>`; links then ask before unsaved changes are lost. The save button stays off until the form's schema passes; a custom field that uses a hidden input puts `data-field="<name>"` on its frame, or the bar can't lead to it. `onSuccess` runs when the answer arrives, even if the form's window was closed meanwhile, so it must not rely on the form still being there.
- **`instant = true`** is set on each public page that needs the check, never on the `(site)` layout: there it overrides `instant = false` of the slug pages.
- **Breadcrumbs** on public pages are `PathTrail` (`~/blog/backend`), through `PageHero` on list pages. **Pagination** is `PageNav` everywhere (`Pagination` in the admin, `ListPager` on static lists).
- **Blog HTML** from Tiptap is sanitized on every write (`src/server/core/rich-text.ts` allow-list); never render unsanitized. Admin list fields use repeated names (`MultiSelectField`), hidden JSON (`ShotsField`), or one item per line; `form-helpers.ts` normalizes them to arrays for Zod.
- **Pasted, dropped and device files** in the editor are `blob:` addresses in the browser tab until the form is saved; `useBeforeSend()` then uploads them. Every upload is a new file, never compared with the library. A field for a picture's alt text is always labelled `ALT_LABEL` (`src/lib/alt-text.ts`).
- **Code in posts** is stored without colours; `highlightCode()` (`src/lib/rich-text/highlight-html.ts`) adds them on the server when a post or its preview is shown, with the editor's own `lowlight`.
- **Media files** are always addressed as `/media/<path>` (`MediaAsset.url`), never by a store's own URL. The address holds the clean file name (`designer.png`, then `designer-1.png`; nothing random) and changes only through `updateMedia`, which updates every post and project and keeps the old address as a redirect (`MediaAddress`). Get a new one from `reserveAddress()`, never by building a path. A new column that stores a media address goes into `updateReferences()` (`media-address.repository.ts`) and into `findUses()` and `byUsage()` (`media.repository.ts`). New uploads go to the store chosen in Settings (`uploadDriver()`); for an existing file open the store its row names (`MediaAsset.driver`). A new driver implements `MediaStorage` and must pass `tests/storage/contract.ts` (`pnpm test:storage` runs it on the real cloud stores).
- Admin auth uses `AUTH_SECRET`; `SEED_ADMIN_*` seeds the first admin (`pnpm db:seed`). Never commit real passwords (`.env` is gitignored).
- **Cache Components is on** (`cacheComponents: true`, `partialPrefetching: true`). `revalidate`, `dynamic`, and `dynamicParams` exports fail the build; use `"use cache"` + `cacheLife`/`cacheTag`. Request data (`cookies()`, `headers()`, `searchParams`, `auth()`) must sit behind `<Suspense>` on public pages; the admin is rendered per request (`instant = false` in its layout). `new Date()`/file reads in prerendered pages go inside `"use cache"`. `getSession()` calls `connection()` before `auth()`. Keep primary UI in the prerendered shell; stream only request-dependent parts (e2e tests use role or `{ visible: true }` locators for streamed content). The sign-in form is static; `?next=` and signed-in redirect stream separately.
- **Admin arrives as one finished page:** no `<Suspense>` on an open or reload, so nothing flashes. `LoadingBoundary` (`src/components/admin/loading-boundary.tsx`) adds the boundary only when navigating inside the admin; use it instead of `<Suspense>` there. Sidebar collapse state is copied from cookie to `<html data-admin-sidebar="collapsed">` by the inline script in the root layout (`INIT_SCRIPT`, a plain `<script>`: `next/script` runs too late) before first paint; style with `rail:` and `collapsed:` variants in `globals.css` (never a `collapsed` prop or cookie read). Never call `cookies()`, `headers()`, or `auth()` in the layout or frame.
- **Placeholders while navigating:** every admin page folder needs its own `template.tsx` with `<LoadingBoundary fallback={…}>` (not `loading.tsx`, which would also show on a reload); `tests/unit/admin-helpers.test.ts` checks it.
- **Session cookie:** `portfolio-admin.session-token` (`SESSION_COOKIE_BASE` in `src/lib/auth/session-policy.ts`, also read by `src/proxy.ts`), avoiding `localhost` port collisions and `JWTSessionError`s.
- Only one `next dev` may run per project directory; reuse port 3000.
- Local `.env` `DATABASE_URL`/`DATABASE_URL_UNPOOLED` target **local PostgreSQL** (`localhost:5432`, user `postgres`, DB `next_app_prisma`). Check `pg_isready` on connection errors; never migrate other DBs on that server.
- Schema folder: `output` in `prisma/schema/schema.prisma` is relative to `prisma/schema/` (`../../src/generated/prisma`).
- `prisma/seed.ts` builds its own Prisma client; `tsx` scripts must not import `src/server/*` (`import "server-only"` throws).
- `User.email` uses `citext` (enabled by `user_email_citext` migration); hosted DBs must allow it.
- `@/*` maps to `./src/*`. `src/generated/` is gitignored — never edit by hand.
- Tailwind v4 requires `postcss.config.mjs` (`@tailwindcss/postcss`) so Turbopack doesn't fail on `tw-animate-css` ([DESIGN.md › Setup status](DESIGN.md#setup-status)).
- `next.config.ts` pins `turbopack.root` and `outputFileTracingRoot` to the project dir (prevents parent `pnpm-workspace.yaml` root misdetection). Keep both identical.

## Architecture rules (non-negotiable)

These are summarised from ARCHITECTURE.md §3–§11. Follow them even while the rest of the target structure is still being built.

1. **Layering (modular MVC):** page / Server Action (`*.actions.ts`) / Route Handler (`*.controller.ts`) → `src/server/modules/<name>/<name>.service.ts` (rules, authorization, audit, cache) → `<name>.repository.ts` (every query, nothing else) → `src/server/core/db.ts`; `<name>.model.ts` holds the `select`s and DTO mappers. Only `src/server/core/**` and repositories import `@/server/core/db`, and only services import repositories, which don't check who is asking (ESLint `no-restricted-imports` enforces both). A service runs several repository calls as one with `transaction()` (`src/server/core/transaction.ts`). Files under `src/server/` start with `import "server-only"`, except `*.actions.ts`, which start with `"use server"` instead: every export of a `"use server"` file is a public HTTP endpoint, so it goes only on thin action files, never on services or helpers. Pages and actions call services in-process; they never `fetch` this app's own `/api` (an extra HTTP hop, and it fails at build time). The `/api` Route Handlers are for external clients and call the same services.
2. **Authorization happens in the service and in every Server Action and Route Handler** (`adminAction()` in `src/server/core/action.ts` and `apiRoute()` in `src/server/core/http/route.ts` do it for you). `proxy.ts` redirects are UX only, never the security check. Who may do what is one list, `src/lib/auth/permissions.ts` (roles Admin and Editor): pages and service reads call `requireAccess("posts")`, service writes `assertAccess("posts")`, and an action or route is named after the permission it needs (`"posts.create"`). A new area goes into that list; give it to editors only on purpose. What a role may not open responds with `notFound()` (pages) or 404/401 JSON (API).
3. **Every Server Action and route handler validates input with Zod.** Return typed `{ ok: true, data } | { ok: false, error, fieldErrors? }` results (API: the `{ success, statusCode, message, data, meta }` envelope). Don't throw to the client. Wrap actions with `adminAction()` / `publicAction()` and Route Handlers with `apiRoute()` so validation, authz, logging, and error mapping are uniform. Expected failures are `AppError` (one class, `src/server/core/errors`); `normalizeError()` maps `AppError`, Zod, and Prisma errors and hides everything else behind a reference id.
4. **Return DTOs, not Prisma models.** Always `select` explicit fields. Never send password hashes, tokens, or session secrets to Client Components.
5. **Only `src/env.ts` reads `process.env`.** Add every new variable there (Zod-validated) and in `.env.example`, and read it from `env`, never from `process.env`. App code imports `@/env`; code that runs outside Next.js (`prisma.config.ts`, `prisma/seed.ts`, `playwright.config.ts`, `tests/e2e`, `scripts/*`) imports `src/env-node.ts`, which loads `.env` first.
6. **Admin mutations and security-relevant auth events write an `AuditLog` row** (`writeAudit()`, same transaction).
   `writeAudit(…, tx)` throws, so a change never succeeds without its row; without `tx` (sign-in, sign-out) it only logs.
   **Every cached read is invalidated by its mutation.** Service reads use `"use cache"` + `cacheTag(CACHE_TAGS.x)` + `cacheLife("admin")` after `requireAccess()`, and take what limits the reader (an editor's own posts) as an argument. Declare mutation tags in `*.constants.ts` (`userTags`, `sessionTags`, …) and pass `{ tags }` to `adminAction()` (`updateTag`) and `apiRoute()` (`revalidateTag(tag, { expire: 0 })`; use `"max"` only for background effects). `tests/unit/mutation-tags.test.ts` enforces this. List endpoints use `QueryBuilder` (`query-builder-prisma`, postgresql dialect pinned in `db.ts`). When `select` includes a relation (e.g. `audit.service.ts`), keep `.select(...).executeWithMeta()` and assert rows to `Prisma.<Model>GetPayload<{ select }>` from `<domain>.model.ts` at the mapper boundary.
7. **Schema changes go through migrations:** edit `prisma/schema/*.prisma`, then `pnpm db:migrate --name <descriptive>`, then `pnpm db:generate`. Commit the migration SQL. Never edit an applied migration.

## Frontend conventions

Always follow these, together with the architecture rules above, in every change.

- Style with the semantic token utilities from [DESIGN.md](DESIGN.md) (`bg-background`, `text-muted-foreground`, `border-input`, …), never raw palette colours or hex. Merge classes with `cn()` from the `cn` package and declare variants with `cva`.
- Use Server Components by default. Put `"use client"` on the smallest leaf possible.
- Forms: `<ActionForm action={serverAction}>` (`src/components/forms/action-form.tsx`, `useActionState`) with `TextField`/`PasswordField`/`SubmitButton`. Every form passes the Zod schema of its action as `schema` (a loader declared outside the component), which checks in the browser too; the server's check decides. They must work without JS, have visible labels, link errors via `aria-describedby`/`aria-invalid`, move focus to the first error, and use correct `autocomplete` tokens.
- Interactive primitives are **hand-built in `src/components/ui/` on native platform features**, by the owner's decision (no shadcn library, no Radix): `Dialog`/`Sheet`/`Lightbox` on the modal `<dialog>` (browser-managed focus trap, Esc, focus return), `Tabs` as a WAI-ARIA tablist with roving tabindex, `Accordion` on `<details>`. Reuse them; don't add a second dialog or tab implementation.
- Scroll reveal is CSS-only (`<Reveal>` + scroll-driven animation in globals.css); never hide content with script, and never wrap the hero.
- Every admin segment gets `template.tsx` with a `LoadingBoundary` (layout-stable skeleton) and `error.tsx`; independent widgets load behind their own `LoadingBoundary` and `WidgetBoundary` (`catchError`). The first server render shows no loader: spinners and dimming appear only while navigating (`PendingMark`/`useUrlState` → `ListRegion`) and mutating (`SubmitButton`). Mutations show pending, success, and error states, and destructive ones need confirmation.
- List, filter, and pagination state lives in `searchParams` (`page`, `limit`, `searchTerm`, `sortBy`, `sortOrder`, plus filters), so URLs are shareable and agent-navigable. Rows per page is a dropdown (`PerPageSelect`, 10/20/30/40/50/100).
- Admin pages must be fully usable at 375px, 768px and 1280px: never hide a column or trap content in a box that can't scroll. Fixed-height layouts use the `admin-list:` variant (DESIGN.md).
- Images use `next/image` with `sizes`, and `decoding="sync"` when they are seen as the page opens; fonts use `next/font`; third-party scripts use `next/script`. Respect `prefers-reduced-motion`.

## Code size limits

ESLint enforces these as errors, so `pnpm lint`, the pre-commit hook, and CI all fail on a violation. Blank lines and comments don't count.

| Unit                                                                         | Max lines |
| ---------------------------------------------------------------------------- | --------- |
| Component file (`*.tsx`)                                                     | 200       |
| Any function (component body, hook, Server Action, service function, helper) | 150       |

`src/components/ui/**` (hand-built primitives, one family per file) and test files are exempt. Don't silence the rules with `eslint-disable`; split the code by responsibility instead:

- **Big page or component:** extract sections into subcomponents. Pieces used by one route go in a private `_components/` folder beside it (the `_` keeps it out of routing); shared ones go in `src/components/`.
- **Client logic:** move state and effects into a custom hook (`use-<name>.ts`) next to the component, and keep `"use client"` on the leaf that renders.
- **Non-JSX code in a `.tsx` file:** move `cva` variant maps, Zod schemas, types, and pure helpers into a sibling `.ts` file or `src/lib/`.
- **Long Server Action:** keep it to parse → service call. The business logic belongs in the module service, split into named functions; cache invalidation is declared in the module's tag map.

## SEO checklist for any new public page

- `metadata` / `generateMetadata` with a unique `title` (the template adds the site name) and `description`
- `alternates.canonical` set to the page's path
- Added to `src/app/sitemap.ts` (static list or DB query), unless the page is noindex
- JSON-LD via the builders in `src/lib/jsonld.ts` where a schema.org type applies (`BreadcrumbList` for nested pages)
- One `<h1>`, a logical heading order, and landmarks
- Private areas (`(auth)`, `(app)`, `admin`) inherit `robots: { index: false }` from their group layout; never add them to the sitemap

## Definition of done

Before you call a change complete:

1. `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm test` are clean, and the relevant `pnpm test:e2e` specs pass (e2e includes axe checks).
2. For any schema change: the migration is committed and `pnpm db:generate` has run.
3. For UI changes: run the dev server and exercise the flow in a browser, including keyboard-only use and a narrow (375px) viewport. Passing type checks do not prove a feature works.
4. Update ARCHITECTURE.md's Implementation status table (and DESIGN.md's Setup status and token tables for UI/theme changes), and update `.env.example` and README.md if setup changed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
