# Plan: original backgrounds, and a RAG assistant

Written on 2026-12-27, before the code. Both pieces ship on one branch and in one pull request, in separate commits. What was really built is in ARCHITECTURE.md; how the assistant works is explained step by step in [docs/ASSISTANT-GUIDE.md](../ASSISTANT-GUIDE.md) (Bangla).

## Piece 1: backgrounds

### The goal

Backgrounds that are designed and written for this site, that move in interesting ways, and that the owner can choose between in the admin.

### Ideas that were weighed

| Idea                                                            | Strength                                     | Weakness                                                      | Verdict |
| --------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------- | ------- |
| **Murmuration**: a flock of small folded darts turning as one   | Real objects, never the same twice, reacts   | Needs depth and light, or it looks like dust                  | Build   |
| **Light loom**: many fine threads in waves, light running along | Calm, elegant, reads as data moving          | "Wave lines" are common, so the weave and light must carry it | Build   |
| **Orrery**: nested engraved rings and bodies, a slow instrument | Precise, fits an engineer, strong silhouette | Can compete with the portrait, so it sits off-centre          | Build   |
| Contour map of a moving landscape                               | Cheap, quiet                                 | A full-screen shader on every pixel; a known motif            | No      |
| Fluid or ink simulation                                         | Impressive                                   | Heavy on phones, and busy behind text                         | No      |
| Ray-marched glass shapes                                        | Impressive                                   | Far too heavy for phones                                      | No      |
| Isometric city, circuit board, "matrix" rain                    | Easy to read                                 | Clichés                                                       | No      |

### How they are built

- **Plain WebGL 2, no library.** The present scene brings in Three.js. The new ones move everything in the vertex shader, so they need a few kilobytes, and the main thread only sets a handful of numbers per frame.
- **One stage for all scenes** (`src/components/effects/background/stage.ts`): size, pointer, theme colours, play and pause, hidden tabs, reduced motion, slow devices. A scene only draws. The present scene moves onto the same stage and otherwise stays as it is, in its own folder, so it can be deleted in one step.
- **Frame rate:** 60 on computers and 30 on phones, and the stage lowers the resolution, then the rate, when a device can't keep up.
- **Setting:** a new `background` row in `SiteSetting`. No migration. Default `constellation`, so the live look doesn't change by itself.
- **No flash:** the public layout reads the choice through a cached, tagged getter, so the name of the scene is already in the prerendered HTML. The browser loads that one scene and nothing else, and the canvas stays invisible until its first frame is ready. Until then, and without WebGL or with Save-Data, the CSS glows show, as today.
- **Admin:** Settings › Background shows every choice as a real, still picture of the scene, and the selected one moving behind sample text, in the theme that is on.

## Piece 2: the assistant

### What it is for

Recruiters and clients ask about the owner's projects, work, skills, experience, services, posts and contact details, and get a short answer that rests on the site's own published content, with links to it. Everything else gets a polite no and a way to reach the owner. It is not an agent: the code always searches first and then answers.

### Where the vectors live

| Option                                | For                                                                                                        | Against                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **pgvector in the same Postgres**     | One database, one backup, one bill. Content and index change together. Vector and word search in one query | The host must offer the extension                                           |
| Hosted vector database (Pinecone, …)  | Grows to billions of vectors                                                                               | A second system, key and bill, and keeping two stores in step is our job    |
| Separate search engine (Typesense, …) | Typo tolerance, facets                                                                                     | Same, and a server to run                                                   |
| All content in the prompt, no search  | Nothing to build                                                                                           | The blog posts alone are hundreds of thousands of tokens for every question |

pgvector is the choice. A few thousand passages are nothing for it.

**Prisma.** Prisma has no vector type, and it writes `DROP INDEX` into the next migration for indexes it can't express. So the index tables (`document`, `passage`, `sync`) live in their own Postgres schema, `assistant`, which Prisma doesn't look at, and are queried with raw SQL in one repository. Conversations are ordinary tables in the Prisma schema.

**A host without pgvector must not break the build**, because every build runs `prisma migrate deploy`. The migration therefore creates the tables without a vector column and then calls a database function, `assistant.enable_vectors()`, which adds the extension, the column and the index if it can and returns `false` if it can't. Without vectors the assistant searches by word only. The function runs again at every sync, so enabling the extension later is enough. CI proves both cases: one job runs on `pgvector/pgvector:pg17`, the migrations job stays on plain `postgres:17`.

### The two paths

```
Content path (nobody waits)                       Question path (a visitor waits)

admin save, deploy, daily job                     POST /api/chat { question }
  → collect published content                       → on/off, same origin, length, rate limits
  → HTML to Markdown                                → conversation from an httpOnly cookie
  → hash: unchanged? stop                           → follow-up? rewrite it to stand alone
  → split at headings                               → embed the question
  → embed (gemini-embedding-2, 768)                 → search by meaning + by word, merge (RRF)
  → replace the passages in one transaction         → optional rerank
  → remove what is no longer published              → rules + numbered passages → model
                                                    → stream text, sources and contact card
                                                    → save the turn, tokens and timings
```

### Decisions

| Topic           | Decision                                                                                     | Why                                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| SDK             | AI SDK 7 (`ai`, `@ai-sdk/react`)                                                             | Asked for; one interface for every provider                                                                     |
| Answering model | `google:gemini-3.5-flash-lite`                                                               | Stable, fast, free tier. Larger models only if the evals ask for one                                            |
| Embedding model | `google:gemini-embedding-2`, 768 dimensions                                                  | Stable, over 100 languages, normalises shortened vectors itself. Google recommends 768, 1536 or 3072            |
| Fallback        | OpenRouter free models, when `OPENROUTER_API_KEY` is set and Gemini can't start an answer    | Free models come and go and have low limits: fine as a backup, wrong as the main one                            |
| Changing models | `ASSISTANT_CHAT_MODEL`, `ASSISTANT_FALLBACK_MODEL` as `provider:model`                       | Another model is a setting, another provider is one line                                                        |
| Search          | Hybrid: vectors and Postgres full-text, merged by rank                                       | Vectors miss names and versions, words miss meaning                                                             |
| Facts first     | Site facts and blog posts are searched separately, with a fixed share each                   | The posts are long tutorials with invented example people and prices. Mixed together they would drown the facts |
| Always included | A short profile passage: role, availability, contact                                         | Nearly every conversation needs it                                                                              |
| Reranking       | A seam, not a dependency                                                                     | With this little content it must first prove itself in the evals (post 05 says the same)                        |
| When to index   | After any change that expires a public content tag, plus once a day                          | The tags already say what each mutation changes, and a test keeps them complete. No service needs a new line    |
| Conversation    | On the server, 30 days, deletable by the visitor                                             | The browser can't forge what the assistant "said"                                                               |
| Handing over    | A tool without power: it shows the existing contact form, filled in. The visitor sends it    | A tricked model can't send anything                                                                             |
| Answers         | Shown as text. The only links are our own sources                                            | Nothing the model writes becomes HTML or a URL                                                                  |
| Limits          | Per visitor per minute and day, and for the whole site per day; visitor addresses are hashed | Bounds the bill, and stores no raw address                                                                      |
| No key          | The chat opens, says it isn't available, and offers email, WhatsApp and the form             | Polite failure                                                                                                  |
| Frameworks      | No LangChain                                                                                 | One source and a few hundred lines are easier to read and fix                                                   |

### Where this differs from post 05

- Facts and posts are searched apart, for the reason above.
- The index works without vectors and without a key, instead of failing.
- Indexing hangs on the cache tags, not on each service.
- Only the numbered sources that the answer really cites are shown.
- Tests talk to a small fake of the Gemini and OpenRouter APIs over HTTP, so the real provider packages are tested too.

### Checking it

- **Unit tests:** splitting, HTML to Markdown, prompt building, citations, model settings, anonymisation of every indexed document.
- **Database tests** (`pnpm test:assistant`): an unchanged document costs nothing, unpublished ones disappear, drafts are never indexed, both halves of the search return results, it works without vectors.
- **E2e:** streaming, sources, follow-ups, contact card, limits, provider down, no key, axe, phone size.
- **Evals** (`pnpm assistant:eval`): at least 30 questions in two languages, with traps. Recall is plain comparison; groundedness is judged by a second model call and needs a real key.

### Order of work

1. Backgrounds: stage, three scenes, setting, previews, tests, docs.
2. Index: migration, sources, splitting, embedding, search, database tests.
3. Answers: models, prompt, route, limits, conversations.
4. Chat window, admin (switch, state of the index, conversations), privacy page.
5. Evals, e2e, CI, learning guide.
6. Merge the latest `main`, run every check again, open the pull request.
