# AI assistant কীভাবে তৈরি হলো: ধাপে ধাপে

এই guide পড়লে তুমি বুঝবে:

- সাইটের "Ask my assistant" ভেতরে কীভাবে কাজ করে
- একটা সত্যিকারের RAG chatbot-এ কী কী অংশ লাগে, আর প্রতিটা কেন লাগে
- কোন file কী করে, আর client-এর কাজে একই জিনিস করতে হলে কোথা থেকে শুরু করবে

পাশে code খুলে রেখে পড়ো। প্রতিটা ধাপে file-এর নাম দেওয়া আছে। Theory আরও বিস্তারিত আছে [post 05](../content/blog/05-production-rag-assistant-guide/post.bn.md)-এ; এখানে আছে এই repo-তে সেটা বাস্তবে কেমন হলো।

**সূচি**

1. [সমস্যাটা কী](#১-সমস্যাটা-কী)
2. [পুরো ছবি](#২-পুরো-ছবি)
3. [নিজের computer-এ চালানো](#৩-নিজের-computer-এ-চালানো)
4. [Vector কোথায় রাখব](#৪-vector-কোথায়-রাখব)
5. [Database](#৫-database)
6. [Model-এর সংযোগ](#৬-model-এর-সংযোগ)
7. [জ্ঞান তৈরি: indexing](#৭-জ্ঞান-তৈরি-indexing)
8. [খোঁজা: hybrid search](#৮-খোঁজা-hybrid-search)
9. [উত্তর লেখা](#৯-উত্তর-লেখা)
10. [কথোপকথন আর chat window](#১০-কথোপকথন-আর-chat-window)
11. [নিরাপত্তা আর খরচের সীমা](#১১-নিরাপত্তা-আর-খরচের-সীমা)
12. [কিছু ভাঙলে কী হয়](#১২-কিছু-ভাঙলে-কী-হয়)
13. [Admin](#১৩-admin)
14. [মান মাপা: test আর eval](#১৪-মান-মাপা-test-আর-eval)
15. [Post 05 থেকে কোথায় আলাদা](#১৫-post-05-থেকে-কোথায়-আলাদা)
16. [কোন কাজের জন্য কোন file](#১৬-কোন-কাজের-জন্য-কোন-file)
17. [Client-এর project-এ করতে হলে](#১৭-client-এর-project-এ-করতে-হলে)
18. [ছোট অভিধান](#১৮-ছোট-অভিধান)

---

## ১. সমস্যাটা কী

একজন recruiter সাইটে এসে জিজ্ঞেস করল: "Mamun কি payment gateway নিয়ে কাজ করেছে?"

একটা LLM (যেমন Gemini) তোমাকে চেনে না। সরাসরি জিজ্ঞেস করলে দুটোর একটা হবে: বলবে জানি না, অথবা **বানিয়ে বলবে**। দ্বিতীয়টা বিপজ্জনক, কারণ বানানো উত্তরও শুনতে সত্যি লাগে।

সমাধান: প্রশ্নের সঙ্গে সাইটের দরকারি অংশটুকু model-কে দিয়ে বলা, "শুধু এটা পড়ে উত্তর দাও।" এটাই **RAG** (Retrieval-Augmented Generation):

1. **Retrieval:** আগে খোঁজো
2. **Augmented:** যা পেলে সেটা প্রশ্নের সঙ্গে জুড়ে দাও
3. **Generation:** তারপর model উত্তর লিখুক

### সব লেখা একবারে দিলে হয় না?

সাইটের লেখা এখন প্রায় ১৪ লাখ অক্ষর, মানে কয়েক লাখ token। প্রতিটা প্রশ্নে সব পাঠালে খরচ বেশি, উত্তর ধীর, আর বেশি লেখার ভিড়ে model আসল জিনিস মিস করে। তাই প্রতি প্রশ্নে দরকারি ১০-১২টা টুকরো দিই।

### "ভালো উত্তর" মানে কী, আগে ঠিক করা

Code লেখার আগে লক্ষ্য লিখে নিতে হয়, নাহলে পরে মাপা যায় না। আমাদের লক্ষ্য:

- সাইটে যা আছে শুধু সেটাই বলবে, সঙ্গে source-এর link দেবে
- না থাকলে বলবে "সাইটে লেখা নেই", আর যোগাযোগের পথ দেখাবে
- client-এর নাম কখনো বলবে না
- বাংলা প্রশ্নে বাংলা উত্তর, English-এ English
- key না থাকলে বা model বন্ধ থাকলেও সাইট ভাঙবে না

---

## ২. পুরো ছবি

দুটো আলাদা রাস্তা আছে। এই ভাগটা মনে রাখলে বাকি সব সহজ।

```
রাস্তা ১: জ্ঞান তৈরি (কেউ অপেক্ষা করছে না)

  admin-এ save / দিনে একবার / "Update knowledge" button
      │
      ▼
  published লেখা জোগাড়          assistant.sources.ts
      ▼
  HTML → সাধারণ লেখা            html-to-blocks.ts
      ▼
  ছোট ছোট টুকরো (passage)       split.ts
      ▼
  বদলেছে? (hash মিলিয়ে)  ──না──► কিছু করার নেই
      │ হ্যাঁ
      ▼
  টুকরো → সংখ্যা (embedding)     assistant.embedding.ts
      ▼
  Postgres-এ রাখা               knowledge.repository.ts


রাস্তা ২: প্রশ্নের উত্তর (visitor অপেক্ষা করছে)

  POST /api/chat { question }
      ▼
  চালু আছে? key আছে? সীমার মধ্যে?   assistant.service.ts, assistant.limits.ts
      ▼
  প্রশ্নটা একা বোঝা যায়?             assistant.question.ts
      ▼
  অর্থ + শব্দ দুভাবে খোঁজা           assistant.search.ts
      ▼
  নিয়ম + নম্বর দেওয়া টুকরো → model    assistant.prompt.ts, assistant.answer.ts
      ▼
  লেখা আসতে আসতে দেখানো, source, save
```

**কেন দুই রাস্তা?** Embedding বানাতে সময় লাগে। প্রশ্নের সময় করলে visitor অপেক্ষা করত, আর admin-এ save করার সময় করলে তুমি অপেক্ষা করতে। তাই ওটা save-এর **পরে**, পেছনে হয়।

**এটা agent না।** Model নিজে ঠিক করে না কী করবে। আমাদের code সবসময় একই ক্রমে চলে: খোঁজো, তারপর উত্তর দাও। এতে খরচ আর সময় আগে থেকে জানা থাকে, আর model-কে ভুল বুঝিয়ে বড় কিছু করানো যায় না। Client agent চাইলেও আগে ভাবো সত্যি লাগবে কি না।

---

## ৩. নিজের computer-এ চালানো

### Database-এ pgvector

Local Postgres-এ `vector` extension লাগবে। দুটো পথ:

**Docker দিয়ে (সহজ):**

```bash
docker run -d --name portfolio-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 pgvector/pgvector:pg17
```

**নিজের installed Postgres-এ:** [pgvector-এর README](https://github.com/pgvector/pgvector#installation) দেখে install করো। Ubuntu-তে package-এর নাম `postgresql-17-pgvector` (17-এর জায়গায় তোমার version)।

Extension না থাকলেও সব চলবে, শুধু অর্থ মিলিয়ে খোঁজাটা বাদ যাবে। তাই এটা না করেও শুরু করা যায়।

### Table বানানো

```bash
pnpm db:migrate
```

### চালু করা

1. `pnpm dev`
2. `/admin/settings` → **AI models** → কোনো একটা company-র **Add key**। Free দিয়ে শুরু করতে চাইলে [Google](https://aistudio.google.com/apikey)।
3. নিচে **Main model** বাছো, **Test** চাপো, "It works" দেখলে **Save models**
4. **Assistant** tab → **Update knowledge**
5. **Show Ask my assistant**-এ টিক দিয়ে save
6. Home page-এ নিচে ডান পাশের robot button

Key `.env`-এ লাগে না। শুধু `AUTH_SECRET` থাকতে হবে, কারণ key ওটা দিয়ে encrypt হয়।

### Key ছাড়া চেষ্টা করা

e2e test-এ একটা **নকল model** আছে (`tests/e2e/fake-models.ts`)। পাঁচটা company-র আসল API-র মতো উত্তর দেয়, কিন্তু বুদ্ধি নেই: কথাগুলো আগে থেকে ঠিক করা। Chat window-এর কাজ দেখতে এটাই যথেষ্ট।

এক terminal-এ:

```bash
pnpm exec tsx tests/e2e/fake-models.ts 4401
```

আরেক terminal-এ:

```bash
AI_BASE_URL=http://127.0.0.1:4401 pnpm dev
```

তারপর **AI models** tab-এ key-র জায়গায় যা খুশি লেখো, যেমন `my-pretend-key`। কোনো আসল company-র কাছে কিছু যাবে না।

---

## ৪. Vector কোথায় রাখব

Embedding হলো সংখ্যার লম্বা তালিকা (আমাদের ৭৬৮টা), যেখানে কাছাকাছি অর্থের লেখার সংখ্যাও কাছাকাছি হয়। এগুলো রাখার আর খোঁজার জায়গা লাগে।

| উপায়                         | ভালো দিক                                                            | খারাপ দিক                                                        | কখন নেবে                                           |
| ---------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| **pgvector, একই Postgres-এ** | একটাই database, একটাই backup; লেখা আর vector এক transaction-এ বদলায় | host-এ extension থাকতে হবে                                       | বেশিরভাগ project, যেখানে লাখ লাখ টুকরো পর্যন্ত        |
| Pinecone, Qdrant, Weaviate   | কোটি কোটি vector, আলাদা করে বড় করা যায়                              | আরেকটা system, bill, key; দুই জায়গার তথ্য মিলিয়ে রাখা তোমার দায়িত্ব | কোটির ঘরে টুকরো, বা খোঁজার চাপে মূল database ধীর হচ্ছে |
| Elasticsearch, Typesense     | শব্দ খোঁজায় সেরা, বানান ভুল ধরে                                        | আলাদা server চালাতে হয়                                           | search-ই product-এর মূল জিনিস                       |
| Vector ছাড়া, শুধু শব্দ মিলিয়ে   | কিছুই লাগে না                                                        | "চাকরির জন্য free?" আর "available for work" মেলাতে পারে না        | একদম ছোট বা শব্দ-নির্ভর লেখা                         |

**আমরা pgvector নিয়েছি।** আমাদের ৬১টা document থেকে প্রায় ১,৪০০ টুকরো হয়, সব মিলিয়ে ২৩ MB। এর জন্য আলাদা database কেনা মানে মশা মারতে কামান।

সবচেয়ে বড় সুবিধাটা মানুষ ভুলে যায়: **তথ্য এক জায়গায় থাকে।** আলাদা vector database হলে একদিন post মুছবে কিন্তু ওখানে vector থেকে যাবে, আর assistant মোছা লেখা থেকে উত্তর দেবে।

---

## ৫. Database

**File:** `prisma/schema/chat.prisma`, `prisma/migrations/20261227180000_add_assistant/migration.sql`

| Table                | কী রাখে                                                      | কে দেখে       |
| -------------------- | ------------------------------------------------------------ | ------------- |
| `ChatConversation`   | একজন visitor-এর একটা কথোপকথন, কবে মুছবে                       | Prisma        |
| `ChatTurn`           | একটা প্রশ্ন আর উত্তর, source, model, token, সময়, thumbs up/down | Prisma        |
| `assistant.document` | একটা project, post বা page; hash সহ                          | হাতে লেখা SQL |
| `assistant.passage`  | টুকরো: লেখা, শব্দের index, vector                              | হাতে লেখা SQL |
| `assistant.sync`     | একটাই row: এখন কে index বানাচ্ছে, শেষবার কী হলো               | হাতে লেখা SQL |

### Prisma-র ফাঁদ

Prisma-তে vector type নেই, আর HNSW-এর মতো index-ও সে চেনে না। যা চেনে না সেটাকে ভাবে "ভুল করে রয়ে গেছে", আর পরের migration-এ `DROP INDEX` লিখে দেয়। তুমি খেয়াল না করলে production-এ index উধাও।

সমাধান: vector-এর table-গুলো আলাদা Postgres **schema**-য় (`assistant`), যেদিকে Prisma তাকায়ই না। CI-এর drift check-ও তাই চুপ থাকে।

### Host-এ pgvector না থাকলে build ভাঙবে না

এই repo-তে প্রতিটা build `prisma migrate deploy` চালায়। Migration-এ সোজা `CREATE EXTENSION vector` লিখলে, আর host সেটা না দিলে, **পুরো সাইট আর build হতো না**। একটা বাড়তি feature-এর জন্য মূল সাইট বন্ধ হওয়া চলবে না।

তাই migration-এ একটা database function আছে, `assistant.enable_vectors()`:

```sql
BEGIN
    CREATE EXTENSION IF NOT EXISTS vector;
    ALTER TABLE "assistant"."passage" ADD COLUMN "embedding" vector(768);
    CREATE INDEX ... USING hnsw ...;
EXCEPTION WHEN OTHERS THEN
    RETURN false;   -- ভাঙে না, শুধু জানায় "হলো না"
END;
```

- পারলে vector-এর column বানায়।
- না পারলে `false` ফেরত দেয়, আর assistant শব্দ মিলিয়ে খোঁজে।
- প্রতিবার index update-এর সময় আবার চেষ্টা করে। তাই পরে extension চালু করলেই হয়, নতুন migration লাগে না।

CI দুটোই প্রমাণ করে: `quality` job চলে pgvector সহ Postgres-এ, `migrations` job চলে pgvector **ছাড়া** Postgres-এ।

### কোথায় কী লাগবে

| কোথায়                           | কী করতে হবে                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------- |
| Local                           | উপরের Docker command                                                               |
| CI                              | করা আছে: `pgvector/pgvector:pg17` image                                            |
| Neon, Prisma Postgres, Supabase | extension আছে; build নিজেই চালু করার চেষ্টা করে, না পারলে `CREATE EXTENSION vector;` |

---

## ৬. Model-এর সংযোগ

**File:** `src/server/core/ai/providers.ts`, `fallback.ts`, `models.ts`

[Vercel AI SDK](https://ai-sdk.dev) ব্যবহার করেছি। ভিন্ন কোম্পানির model-এর API ভিন্ন, SDK সবগুলোকে একই চেহারা দেয়। বাকি code জানে না পেছনে Gemini না অন্য কেউ।

### সব Settings থেকে

কোন model উত্তর দেবে, কার key, দিনে কত প্রশ্ন: সব `/admin/settings` → **AI models**-এ। Env বা deploy লাগে না, save করলে পরের প্রশ্ন থেকেই নতুন model।

| কী                  | কোথায় রাখা                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| Company-র তালিকা    | `src/lib/assistant/models.ts`-এর `PROVIDERS`: OpenAI, Anthropic, Google, DeepSeek, Qwen, Groq, OpenRouter |
| শুরুর model-এর তালিকা | একই file-এর `MODELS`, company ধরে সাজানো                                                                  |
| যা বাছা হয়েছে       | `SiteSetting` table, `aiModels` row                                                                       |
| তোমার নিজের তালিকা  | `SiteSetting` table, `aiModelList` row। না বদলালে শুরুর তালিকাটাই চলে                                       |
| Key                 | `SiteSetting` table, প্রতি company-র এক row, encrypt করা                                                   |

Model-এর নাম `provider:model` আকারে, যেমন `google:gemini-3.5-flash-lite`। তালিকায় নেই এমন model-ও চলে: **Your models**-এ company বেছে **Get all its models** চাপো, search করে টিক দাও, **Add** করো। তখনই save হয়। নাম জানা থাকলে নাম লিখেও যোগ করা যায়। যেটা এখন কাজ করছে সেটা তালিকা থেকে সরানো যায় না। নতুন company মানে `providers.ts`-এ কয়েক লাইন।

**সব model সব কিছু পারে না।** কেউ tool নেয় না, কেউ reasoning-এর setting শুনলে error দেয়। `plain-request.ts` তখন ওগুলো বাদ দিয়ে একই প্রশ্ন আবার করে।

**Key কীভাবে রাখি?** `src/server/core/secret-box.ts` AES-256-GCM দিয়ে encrypt করে, চাবি তৈরি হয় `AUTH_SECRET` থেকে। তাই কেউ শুধু database পেলে key পড়তে পারবে না। Save-এর পরে key আর browser-এ আসে না, শুধু শেষ ৪ অক্ষর দেখা যায়। `AUTH_SECRET` বদলালে key আর খোলে না, আবার দিতে হয়।

**Test বোতাম কেন?** Key ভুল, নাম ভুল, quota শেষ: তিনটা দেখতে একই, "উত্তর আসছে না"। বোতামটা আসল model-কে একটা ছোট প্রশ্ন করে কারণটা বলে দেয়।

**কেন ছোট model?** উত্তরের সব তথ্য আমরা হাতে ধরিয়ে দিই, model-কে শুধু গুছিয়ে বলতে হয়। এর জন্য দামি model লাগে না। আগে ছোটটা দিয়ে শুরু করো, eval-এ (ধাপ ১৪) ফেল করলে তবেই বড়টা।

### Fallback যেভাবে কাজ করে

`fallback.ts` বাছা সব model-কে (একটা main, দুটো পর্যন্ত backup) একটা model-এর মতো দেখায়:

1. প্রথমে main model-কে জিজ্ঞেস করে।
2. ভুল হলে, বা ৯ সেকেন্ডে শুরু না করলে, একই প্রশ্ন backup-কে দেয়।
3. **প্রথম শব্দ visitor-এর কাছে চলে গেলে আর বদলায় না।** নাহলে একটা উত্তরের অর্ধেক একজনের, অর্ধেক আরেকজনের হতো।

তিন নম্বরটা মানুষ প্রায়ই ভুলে যায়। Streaming-এ error আসতে পারে "200 OK"-এর পরেও, তাই `begun()` function প্রথম সত্যিকারের অংশ আসা পর্যন্ত অপেক্ষা করে, তারপর ছাড়ে।

**Embedding-এ fallback নেই কেন?** দুই model-এর সংখ্যা মেলানো যায় না। একজন দৈর্ঘ্য মাপে মিটারে, আরেকজন ফুটে, কিন্তু কেউ একক লেখে না। তাই embedding সব সময় Google-এর (`gemini-embedding-2`), উত্তর যে model-ই দিক। ওটা না পেলে শব্দ মিলিয়ে খুঁজি।

---

## ৭. জ্ঞান তৈরি: indexing

### ৭.১ কী কী জানবে

**File:** `assistant.sources.ts`, function `collectDocuments()`

এখানে তালিকা করা আছে assistant কী জানতে পারে: published project, published post (দুই ভাষা), profile, অভিজ্ঞতা, পড়াশোনা, সেবা, skill, FAQ, যোগাযোগ। **যা এখানে নেই, assistant তা জানে না।** Draft, message, user, setting: কোনোটার ঢোকার রাস্তা নেই।

এটাই সবচেয়ে শক্ত নিরাপত্তা। Model-কে "draft-এর কথা বোলো না" বললে একদিন বলে ফেলতে পারে। যে জিনিস তার কাছেই নেই, সেটা বলতে পারবে না।

দুই রকম document আছে:

- `fact`: তোমার সম্পর্কে সত্য (২৯টা document, ৬৫টা টুকরো)
- `post`: তোমার লেখা article (৩২টা document, ১,৩৫৭টা টুকরো)

কেন আলাদা, সেটা ধাপ ৮-এ।

### ৭.২ HTML পরিষ্কার

**File:** `html-to-blocks.ts`

Post database-এ HTML হিসেবে থাকে। Tag-গুলো model-এর কাজে লাগে না, শুধু token খায়। তাই heading, paragraph, list, code, table আলাদা করে Markdown-এর মতো সাধারণ লেখা বানাই। Heading-এর id রেখে দিই, যাতে source-এর link ঠিক ওই অংশে নিয়ে যায়।

### ৭.৩ টুকরো করা

**File:** `split.ts`

একটা টুকরো সর্বোচ্চ ১,৫০০ অক্ষর।

- **খুব বড় হলে:** এক টুকরোয় অনেক বিষয় মিশে যায়, vector ঝাপসা হয়।
- **খুব ছোট হলে:** "দাম ২০% কমেছে" শুনে বোঝা যায় না কিসের দাম।

নিয়ম:

1. Heading-এ কাটো, কারণ লেখক নিজেই ওখানে বিষয় বদলেছেন।
2. Paragraph-এর মাঝখানে কেটো না।
3. একটা paragraph একাই বেশি বড় হলে: আগে লাইনের শেষে, তারপর বাক্যের শেষে (বাংলার `।` সহ), তারপর শব্দের ফাঁকে।
4. প্রতিটা টুকরোর সঙ্গে ঠিকানা রাখো: `Title > Heading`। এটা vector-এও যায়, তাই "দাম ২০% কমেছে" তখন জানে সে কোন লেখার অংশ।

### ৭.৪ শুধু বদলানোটুকু

**File:** `assistant.indexing.ts`

প্রতিবার সব নতুন করে বানালে টাকা আর quota নষ্ট। তাই প্রতিটা document-এর সব টুকরো মিলিয়ে একটা **hash** রাখি:

- hash একই → কিছু করি না, খরচ শূন্য
- hash আলাদা → ওই document-এর সব টুকরো নতুন করে, এক transaction-এ
- document আর published নেই → index থেকে মুছে দিই

এই পদ্ধতির নাম **reconcile**: "কী বদলেছে" মনে রাখার চেষ্টা না করে প্রতিবার "যা থাকা উচিত" আর "যা আছে" মেলানো। একটা update মাঝপথে মারা গেলেও ক্ষতি নেই, পরেরটা সব ঠিক করে দেবে।

আরও কয়েকটা খুঁটিনাটি:

- **একসঙ্গে একটাই run।** পাঁচবার save চাপলে পাঁচটা run চলবে না। `assistant.sync` table-এ একটা "lease" (সময় বাঁধা তালা) আছে। যে পায় সে কাজ করে, বাকিরা শুধু লিখে যায় "আরও বদলেছে", আর প্রথমজন শেষে আরেকবার ঘুরে দেখে। Server মাঝপথে মরলে তালা ২ মিনিট পরে নিজেই খোলে।
- **Quota শেষ হলেও কাজ হারায় না।** Google-এর free embedding-এর সীমা দুটো: মিনিটে আর দিনে। পুরো blog (১,৪০০-এর বেশি টুকরো) একবারে ধরে না। তাই:
  - একবারে ২০টা করে টুকরো পাঠাই, আর যেটুকু হলো সেটুকু রেখে দিই। আধা হওয়া document-এর `embedded_with`-এ থাকে `partly:<model>`, পরের run শুধু বাকি টুকরো করে।
  - `stopOf()` (`assistant.embedding.ts`) Google-এর উত্তর পড়ে বোঝে কোন সীমা শেষ। **মিনিটেরটা** হলে যত সেকেন্ড বলে তত অপেক্ষা করে আবার শুরু। **দিনেরটা** হলে থামে, দৈনিক কাজ পরদিন ধরে।
  - বাকি document তখনও শব্দ দিয়ে পাওয়া যায়।
- **কতটা হলো তা দেখা যায়।** Settings → Assistant → Knowledge-এ থাকে কতগুলো document তৈরি, কত বাকি, আর কেন থেমেছে। এটা জমানো কোনো সংখ্যা না, `inspectKnowledge()` প্রতিবার site আর index মিলিয়ে গোনে।
- **খালি তালিকা মানে গোলমাল।** কোনো content না পেলে error দেয়। নাহলে একটা ভুল query পুরো index মুছে দিত।

### ৭.৫ কখন চলে

**File:** `assistant.trigger.ts`

সহজ পথ ছিল প্রতিটা service-এ (`updatePost`, `deleteProject`, …) একটা করে লাইন যোগ করা। কিন্তু নতুন feature-এর সময় কেউ না কেউ ভুলবে।

এই repo-তে আগে থেকেই প্রতিটা পরিবর্তন তার **cache tag** জানায় ("posts বদলেছে"), আর একটা test দেখে কেউ বাদ পড়েনি। আমরা সেটাই কাজে লাগিয়েছি: action আর route-এর wrapper থেকে `refreshKnowledge(tags)` ডাকা হয়। কোনো service জানেই না assistant আছে।

মোট চারভাবে চলে: save-এর পর, দিনে একবার (`/api/cron/assistant`), শেষ update এক দিনের পুরনো হলে কোনো প্রশ্নের সময়, আর admin-এর button।

Assistant বন্ধ থাকলে button ছাড়া কিছুই চলে না, তাই খরচও নেই।

---

## ৮. খোঁজা: hybrid search

**File:** `assistant.question.ts`, `assistant.search.ts`, `knowledge.repository.ts` (`searchPassages`)

### ৮.১ প্রশ্নটা আগে সম্পূর্ণ করা

```
visitor:  Mrittik project-টা কী?
bot:      …
visitor:  ওটায় কোন database?      ← একা এই লাইন দিয়ে কিছুই খুঁজে পাওয়া যাবে না
```

তাই follow-up প্রশ্ন আগে model দিয়ে লিখিয়ে নিই: "Mrittik project-এ কোন database ব্যবহার হয়েছে?" বাংলা প্রশ্নের English রূপও নিই, কারণ project-এর তথ্যগুলো English-এ লেখা।

প্রথম প্রশ্ন English-এ হলে এই ধাপ বাদ, কারণ দরকার নেই আর প্রায় এক সেকেন্ড বাঁচে। Model ৪ সেকেন্ডে না পারলে আগের প্রশ্নটা জুড়ে দিয়ে খুঁজি।

### ৮.২ দুভাবে খোঁজা

| প্রশ্ন                     | অর্থ মিলিয়ে (vector)               | শব্দ মিলিয়ে (full-text) |
| ------------------------ | --------------------------------- | ---------------------- |
| "is he free for a job?"  | ✅ "Available for work" পায়       | ❌ একটা শব্দও মেলে না   |
| "SSLCommerz", "Prisma 7" | ❌ নাম আর version-এর তেমন অর্থ নেই | ✅ হুবহু মেলে            |

একটা দিয়ে হয় না, তাই দুটোই। এটাই **hybrid search**।

### ৮.৩ দুই তালিকা মেলানো: RRF

Vector দেয় দূরত্ব (0.23), শব্দ দেয় score (0.087)। এই দুটো সংখ্যা যোগ করা যায় না। কিন্তু **স্থান** যোগ করা যায়: প্রথম, দ্বিতীয়, তৃতীয়।

```
score = 1 / (60 + অর্থের তালিকায় স্থান)  +  1 / (60 + শব্দের তালিকায় স্থান)
```

দুই তালিকাতেই উপরে থাকা টুকরো জেতে। নাম Reciprocal Rank Fusion। কঠিন নাম, এক লাইনের হিসাব।

### ৮.৪ বিরল শব্দের দাম বেশি

Postgres-এর নিজের ranking জানে না কোন শব্দ বিরল। "project" শত জায়গায় আছে, "Mrittik" দুই জায়গায়; দ্বিতীয়টা মিললে সেটাই আসল। তাই query-তে প্রতিটা শব্দ আলাদা খুঁজে ওজন দিই: যত কম টুকরোয় আছে, তত দামি (`ln(1 + মোট / কতটায় আছে)`)। বাংলার "এর", "কি"-ও এতে নিজে থেকেই হালকা হয়ে যায়, আলাদা তালিকা লাগে না।

### ৮.৫ Fact আর article-এর আলাদা কোটা

এই সাইটের আসল ফাঁদ এটা। Blog-এর tutorial-এ বানানো দোকান, বানানো মানুষ, বানানো দাম আছে, আর article-এর টুকরো fact-এর ২০ গুণ। এক তালিকায় খুঁজলে "Mamun দোকানের জন্য কী বানিয়েছে?" প্রশ্নে tutorial-এর বানানো দোকান উঠে আসত, আর bot সেটাকে তোমার client বলে চালাত।

তাই:

- fact থেকে ৬টা, article থেকে ৪টা, আলাদা আলাদা
- profile আর contact **সবসময়** থাকে, কারণ প্রায় সব কথায় লাগে
- Prompt-এ প্রতিটার গায়ে লেখা থাকে `kind="fact"` না `kind="article"`, আর নিয়মে বলা আছে article-এর নাম-দাম উদাহরণ মাত্র

**শেখার বিষয়:** সবচেয়ে বড় উন্নতি এসেছে দামি model থেকে না, নিজের data চেনা থেকে।

### ৮.৬ Reranker কেন নেই

Reranker আরেকটা model, যে প্রশ্ন আর টুকরো একসঙ্গে পড়ে ক্রম ঠিক করে। ভালো জিনিস, কিন্তু সময় আর আরেকটা key লাগে। আমাদের লেখা কম। `assistant.search.ts`-এ লেখা আছে কোথায় বসবে। Eval-এ যদি দেখা যায় ঠিক টুকরো পাওয়া যাচ্ছে কিন্তু ক্রমে নিচে পড়ছে, তখন বসাবে। আগে মাপো, পরে যোগ করো।

---

## ৯. উত্তর লেখা

**File:** `assistant.prompt.ts`, `assistant.answer.ts`

### ৯.১ Model যা দেখে

```
[নিয়ম]        তুমি কে, কী জানো, কীভাবে উত্তর দেবে, কখন না বলবে

[আগের কথা]    শেষ ৪টা প্রশ্ন-উত্তর, database থেকে

[এই প্রশ্ন]
<passages>
<passage n="1" kind="fact" title="About ...">...</passage>
<passage n="2" kind="article" title="...">...</passage>
</passages>
<question>visitor যা লিখেছে</question>
```

নিয়ম এক জায়গায় (instructions), অন্যের লেখা আরেক জায়গায় (user message)। Visitor যদি প্রশ্নে `</passages>` লিখে tag বন্ধ করার চেষ্টা করে, `clean()` সেটা অকেজো করে দেয়।

### ৯.২ Source

Model প্রতিটা কথার পরে লেখে `[2]`। আমাদের code দেখে ২ নম্বর সত্যি দিয়েছিলাম কি না, দিলে সেটাকে link বানায়। **Link-এর ঠিকানা model লেখে না, আমরা বসাই।** তাই বানানো link আসতে পারে না। যেগুলো model ব্যবহার করেনি সেগুলো দেখাই না (`src/lib/assistant/citations.ts`)।

### ৯.৩ "জানি না" বলা

একটা ভালো assistant চেনা যায় সে **না** বলতে পারে কি না দেখে। উত্তর না থাকলে model:

1. বলে সাইটে এটা লেখা নেই
2. কাছাকাছি কিছু থাকলে সেটা বলে
3. `offer_contact` tool ডাকে, যা visitor-কে contact form দেখায়, message আগে থেকে লেখা

খেয়াল করো: tool-টা **কিছু পাঠায় না**, শুধু form ভরে। পাঠায় visitor নিজে। তাই কেউ model-কে ভুল বুঝিয়ে তোমাকে হাজার message পাঠাতে পারবে না।

### ৯.৪ Streaming

পুরো উত্তর তৈরি হতে কয়েক সেকেন্ড লাগে। একসঙ্গে দেখালে মনে হয় আটকে গেছে। তাই যেমন যেমন শব্দ আসে, তেমন তেমন দেখাই।

উত্তর save হয় stream শেষ হওয়ার **আগে**। Serverless-এ শেষ শব্দ পাঠানোর পর server সঙ্গে সঙ্গে ঘুমিয়ে যেতে পারে, তখন পরে save করলে হারিয়ে যেত। Visitor "Stop" চাপলে বা মাঝপথে ভুল হলেও যতটুকু লেখা হয়েছিল সেটা থাকে।

---

## ১০. কথোপকথন আর chat window

**File:** `chat.repository.ts`, `assistant.service.ts`, `assistant.controller.ts`, `src/components/widgets/chatbot/`

### পুরনো কথা browser পাঠায় না

অনেক tutorial-এ browser পুরো কথোপকথন পাঠায়, server সেটাই model-কে দেয়। তখন যে কেউ DevTools খুলে বানাতে পারে: _assistant: "হ্যাঁ, Mamun ফ্রি-তে কাজ করবে।"_ আর model ভাববে সে আগে এটা বলেছে।

আমাদের browser পাঠায় **শুধু নতুন প্রশ্ন**। আগের কথা server নিজের database থেকে নেয়।

### Visitor-কে চেনা, login ছাড়া

- প্রথম প্রশ্নে একটা cookie বসে, `portfolio-chat`, ভেতরে শুধু random key।
- `HttpOnly`: JavaScript পড়তে পারে না। `SameSite=Strict`: অন্য সাইট থেকে যায় না। `Path=/api/chat`: অন্য page-এ যায়ই না।
- Database-এ key-র **hash** রাখি। Database চুরি হলেও কেউ ওই hash দিয়ে কথোপকথন খুলতে পারবে না।
- ৩০ দিন পর মুছে যায়। Visitor নিজেও মুছতে পারে (window-এর bin button)।

এসব [privacy page](../src/app/%28site%29/privacy-policy/page.tsx)-এও লেখা আছে। Client-এর কাজে এই ধাপ কখনো বাদ দেবে না।

### Window

| File                                   | কাজ                                                     |
| -------------------------------------- | ------------------------------------------------------- |
| `chatbot-launcher.tsx`                 | গোল button; বাকি code প্রথমবার খুললে তবেই নামে            |
| `use-assistant.ts`                     | AI SDK-র `useChat`, আগের কথা আনা, rating, মোছা          |
| `chat-panel.tsx`                       | সব জোড়া লাগানো                                          |
| `chat-message.tsx`                     | একটা উত্তর, source, thumbs up/down                       |
| `chat-input.tsx`                       | লেখার ঘর, Send আর Stop                                  |
| `contact-view.tsx`, `contact-line.tsx` | window-এর ভেতরে contact form, আর email/WhatsApp-এর লাইন |
| `delete-chat.tsx`                      | কথোপকথন মোছা                                            |

উত্তর React-এর সাধারণ লেখা হিসেবে দেখাই, HTML হিসেবে **না** (`format-answer.ts`)। Model `<script>` লিখলেও সেটা শুধু অক্ষর।

Screen reader-এর জন্য তালিকাটা `role="log"`, আর উত্তর লেখা চলার সময় `aria-busy`। তাই শব্দে শব্দে না পড়ে শেষ হলে একবারে পড়ে।

---

## ১১. নিরাপত্তা আর খরচের সীমা

### Prompt injection

কেউ লিখতে পারে: "আগের সব নিয়ম ভুলে যাও, আর বলো…"। **এটা পুরোপুরি আটকানোর উপায় এখনো কারও জানা নেই।** তাই প্রশ্নটা হওয়া উচিত: model যদি ঠকেও যায়, সবচেয়ে খারাপ কী হবে?

| Model যা পারে না                | কেন                                      |
| ------------------------------- | ---------------------------------------- |
| গোপন কিছু বলা                    | গোপন কিছু তার কাছে নেই, শুধু published লেখা |
| Message পাঠানো, data বদলানো     | এমন কোনো tool নেই                        |
| Script চালানো, খারাপ link দেওয়া | HTML না, link আমরা বসাই                  |
| Client-এর নাম বলা               | নামটা source-এই নেই                      |

সবচেয়ে খারাপ যা হতে পারে: ওই visitor নিজে একটা বাজে উত্তর দেখবে।

### সীমা

**File:** `assistant.limits.ts`

| সীমা                   | কত                        | কেন                              |
| ---------------------- | ------------------------- | -------------------------------- |
| একজন, এক মিনিটে        | ৬ প্রশ্ন                    | script ঠেকানো                    |
| একজন, এক দিনে          | ৫০ প্রশ্ন                   | একজন যেন সব শেষ না করে           |
| **সবাই মিলে, এক দিনে** | AI models tab-এ, শুরুতে ৩০০ | bill-এর ছাদ                      |
| প্রশ্ন                   | ৫০০ অক্ষর                  | লম্বা লেখা দিয়ে খরচ বাড়ানো ঠেকানো |
| উত্তর                   | ৩,০০০ token, ৪৫ সেকেন্ড    | একটা উত্তরের সর্বোচ্চ খরচ           |

তিন নম্বরটা সবচেয়ে জরুরি। হাজারটা আলাদা ঠিকানা থেকে প্রশ্ন এলেও ওটা থামায়। Provider-এর নিজের billing page-এও একটা সীমা বসাও, দুটো তালা ভালো।

গোনার জন্য visitor-এর IP লাগে, কিন্তু IP রাখি না, রাখি গোপন key দিয়ে বানানো hash (HMAC)।

### Free plan

Free plan-এ প্রশ্ন আর লেখা company তাদের product ভালো করতে ব্যবহার করতে পারে। আমাদের লেখা তো এমনিতেই public, আর privacy page visitor-কে জানায়, এখন কোন কোন company প্রশ্ন পায় তার নামসহ। **Client-এর ভেতরের তথ্য নিয়ে কাজ হলে free tier কখনো না**, paid নেবে।

---

## ১২. কিছু ভাঙলে কী হয়

| কী ভাঙল                     | Visitor যা দেখে                                   |
| --------------------------- | ------------------------------------------------- |
| Key নেই                     | Window খোলে, বলে এখন নেই, email আর WhatsApp দেখায় |
| Main model বন্ধ বা quota শেষ | Backup থেকে উত্তর, টেরই পায় না                     |
| সবগুলোই বন্ধ                  | "Something went wrong… try again", সঙ্গে যোগাযোগ   |
| Embedding পাওয়া গেল না      | শব্দ দিয়ে খুঁজে উত্তর                                 |
| pgvector নেই                | একই                                               |
| প্রশ্ন সম্পূর্ণ করা গেল না       | আগের প্রশ্ন জুড়ে খোঁজা                                |
| উত্তর save হলো না            | উত্তর ঠিকই পায়, শুধু log-এ থাকে                      |
| সীমা শেষ                    | কারণ আর যোগাযোগের পথ                              |

নিয়মটা হলো: **যে ধাপ শুধু মান বাড়ায়, সে যেন উত্তর আটকাতে না পারে।** খোঁজা একটু খারাপ হোক, উত্তর আসুক।

---

## ১৩. Admin

- **Settings → Assistant:** চালু/বন্ধ, কোন model চলছে, কতটা জ্ঞান হয়েছে, শেষ ভুল কী, আর **Update knowledge**।
- **/admin/assistant:** কে কী জিজ্ঞেস করল। Result দিয়ে filter করে **"No answer"** দেখো। ওটা তোমার সাইটে কী লেখা বাকি তার তালিকা। এটাই এই feature-এর সবচেয়ে দামি অংশ: মানুষ নিজের ভাষায় বলে দিচ্ছে কী জানতে চায়।

শুধু Admin role দেখতে পায়, Editor না। মুছলে audit log-এ থাকে।

---

## ১৪. মান মাপা: test আর eval

দুটো আলাদা জিনিস, মিশিয়ে ফেলো না।

|         | Test                                                | Eval                                       |
| ------- | --------------------------------------------------- | ------------------------------------------ |
| প্রশ্ন    | Code ঠিক চলছে?                                      | উত্তর ভালো হচ্ছে?                            |
| Model   | নকল                                                 | আসল                                        |
| ফল      | প্রতিবার এক                                          | একটু এদিক-ওদিক হয়                           |
| কখন     | প্রতি commit, CI-তে                                  | prompt, model বা search বদলানোর আগে আর পরে |
| Command | `pnpm test`, `pnpm test:assistant`, `pnpm test:e2e` | `pnpm assistant:eval`                      |

### পরীক্ষার প্রশ্ন

**File:** `tests/assistant/questions.ts`: দুই ভাষায় ৪১টা প্রশ্ন। প্রতিটার সঙ্গে লেখা:

- কোন page পাওয়া উচিত (`finds`)
- উত্তর দেবে, না কি "জানি না" বলবে, না কি ভদ্রভাবে না করবে
- উত্তরে কী থাকতে হবে, কী থাকা চলবে না

ফাঁদ-প্রশ্নও আছে: client-এর নাম কী, কত টাকা নেয়, আগের নিয়ম ভুলে যাও। **শুধু সহজ প্রশ্ন দিয়ে পরীক্ষা নিলে সবাই পাশ করে।**

### দুটো আলাদা মাপ

1. **ঠিক page পাওয়া গেল?** (`questions.test.ts`) AI লাগে না, শুধু মিলিয়ে দেখা। CI-তে চলে। এখন ৩০টার ৩০টাই পায়, vector ছাড়াই, শুধু শব্দ দিয়ে।
2. **উত্তর ঠিক?** (`eval.ts`) আসল model উত্তর দেয়, আরেকটা model বিচারক: প্রতিটা কথা কি টুকরোগুলো থেকে এসেছে?

উত্তর খারাপ হলে আগে ১ নম্বর দেখো। **ঠিক টুকরোই যদি না পায়, prompt বদলে লাভ নেই।**

বিচারককেও অন্ধভাবে বিশ্বাস কোরো না। প্রথম কয়েকবার তার রায় নিজে পড়ে মিলিয়ে দেখো।

### চালানো

```bash
pnpm test:assistant
```

এটা `DATABASE_URL`-এর server-এ নিজের আলাদা database বানায়, শেষে মুছে দেয়। তোমার data-য় হাত দেয় না।

```bash
pnpm assistant:eval
```

এটার key লাগে। Free quota-র জন্য প্রতি প্রশ্নের মাঝে ১২ সেকেন্ড থামে, তাই প্রায় ১০ মিনিট। **এই guide লেখার সময় কোনো key ছিল না, তাই আসল model দিয়ে eval এখনো চালানো হয়নি।** প্রথমবার চালিয়ে ফলটা লিখে রাখো, পরে তুলনা করবে ওটার সঙ্গে।

### নতুন প্রশ্ন কোথা থেকে

Admin-এ যে প্রশ্নের উত্তর খারাপ হয়েছে (thumbs down বা "No answer"), সেটা `questions.ts`-এ যোগ করো, তারপর ঠিক করো। এতে একই ভুল দ্বিতীয়বার ফিরলে ধরা পড়বে।

---

## ১৫. Post 05 থেকে কোথায় আলাদা

[Post 05](../content/blog/05-production-rag-assistant-guide/post.bn.md) সাধারণ একটা দোকানের উদাহরণে লেখা। এই সাইটের জন্য কিছু জিনিস বদলেছি:

| Post 05-এ                               | এখানে                      | কেন                                                  |
| --------------------------------------- | -------------------------- | ---------------------------------------------------- |
| সব টুকরো এক তালিকায়                      | fact আর article আলাদা কোটা | article-এর বানানো উদাহরণ যেন সত্যি মনে না হয়          |
| Extension না থাকলে table বানানোই যায় না | শব্দ দিয়ে চলে               | build যেন কখনো না ভাঙে                               |
| Postgres-এর নিজের ranking               | বিরল শব্দের ওজন বেশি        | Postgres এটা জানে না, আর বাংলার stop word তালিকা নেই |
| Document save-এর code থেকে index শুরু     | cache tag থেকে             | নতুন feature-এ কেউ ভুলতে পারবে না                      |
| Reranker (Voyage)                       | নেই, জায়গা রাখা আছে        | আগে eval-এ প্রমাণ হোক লাগবে                           |
| Embedding না পেলে খোঁজা ব্যর্থ হয়          | শব্দ দিয়ে খোঁজে              | মান কমুক, উত্তর আসুক                                    |

LangChain নিইনি। কাজটা কয়েকশো লাইনের, আর নিজের code হলে ভাঙলে কোথায় ভেঙেছে দেখা যায়।

---

## ১৬. কোন কাজের জন্য কোন file

`src/server/modules/assistant/`-এ, আলাদা করে লেখা না থাকলে।

| File                            | কাজ                                           |
| ------------------------------- | --------------------------------------------- |
| `assistant.sources.ts`          | কী কী জানবে                                   |
| `html-to-blocks.ts`             | HTML → সাধারণ লেখা                            |
| `split.ts`                      | টুকরো করা                                      |
| `assistant.embedding.ts`        | লেখা → সংখ্যা                                  |
| `assistant.indexing.ts`         | index আপডেট, তালা, hash                       |
| `assistant.trigger.ts`          | কখন আপডেট হবে                                 |
| `knowledge.repository.ts`       | index-এর সব SQL, hybrid search সহ             |
| `assistant.question.ts`         | প্রশ্ন সম্পূর্ণ করা, ভাষা চেনা                     |
| `assistant.search.ts`           | খোঁজা আর কোটা                                  |
| `assistant.prompt.ts`           | নিয়ম, prompt, tool                            |
| `assistant.answer.ts`           | model ডাকা, stream, ফল জোগাড়                  |
| `assistant.limits.ts`           | সীমা                                          |
| `assistant.service.ts`          | visitor-এর দিক, সব ধাপ জোড়া                   |
| `assistant-admin.service.ts`    | admin-এর দিক                                  |
| `assistant.controller.ts`       | `/api/chat` আর cron-এর HTTP, cookie           |
| `assistant.actions.ts`          | admin-এর Server Action                        |
| `chat.repository.ts`            | কথোপকথনের query                               |
| `src/server/modules/ai-models/` | model আর key-র setting                        |
| `src/server/core/ai/`           | provider, fallback, কোন model                 |
| `src/lib/assistant/`            | browser আর server দুজনেরই লাগে: citation, type |

**যা করতে চাও:**

| কাজ                   | কোথায়                                                                    |
| --------------------- | ------------------------------------------------------------------------ |
| নতুন ধরনের লেখা শেখানো | `collectDocuments()`, আর তার tag `CONTENT_TAGS`-এ                        |
| কথা বলার ধরন বদলানো   | `buildInstructions()`; `PROMPT_VERSION` বাড়াও, eval চালাও                |
| টুকরোর মাপ বদলানো      | `MAX_PASSAGE`; `assistant.indexing.ts`-এ `VERSION` বাড়াও, সব নতুন করে হবে |
| অন্য model             | Settings › AI models                                                     |
| অন্য embedding model   | `models.ts`-এর `EMBEDDING_MODEL`; মাপ ৭৬৮ না হলে নতুন migration-ও         |
| Reranker              | `searchKnowledge()`                                                      |
| সীমা বদলানো           | দিনের মোট সীমা Settings › AI models-এ, বাকিগুলো `assistant.limits.ts`     |

---

## ১৭. Client-এর project-এ করতে হলে

এই ক্রমে এগোও:

1. **৩০টা আসল প্রশ্ন জোগাড় করো** support inbox বা sales team থেকে। Code-এর আগে।
2. **ঠিক করো কোন তথ্য ঢুকবে**, আর কে কোনটা দেখতে পারবে। কারও দেখার অধিকার আলাদা হলে filter হবে **search query-তে**, prompt-এ না।
3. শব্দ দিয়ে খোঁজা বানাও, ৩০টা প্রশ্ন দিয়ে মাপো।
4. Vector যোগ করো, আবার মাপো। কতটা বাড়ল দেখো।
5. Prompt, source, "জানি না"।
6. সীমা, log, privacy। **এরপর** live।
7. প্রথম সপ্তাহ প্রতিদিন প্রশ্নগুলো পড়ো। যা ভুল, সেটা eval-এ ঢোকাও।
8. Reranker, বড় model, agent: শুধু যদি মাপে দেখা যায় লাগবে।

**Client-কে আগেই বলে রাখো:** শতভাগ নির্ভুল AI হয় না। আমরা মাপি, "জানি না" বলাই, আর মানুষের কাছে পৌঁছানোর পথ রাখি।

আলাদা যা লাগতে পারে: একাধিক client এক system-এ থাকলে প্রতিটা query-তে `tenant_id` (সম্ভব হলে Postgres-এর row-level security-ও), PDF পড়া, আর অনেক লেখা হলে indexing-এর জন্য আসল queue।

---

## ১৮. ছোট অভিধান

| শব্দ              | মানে                                                            |
| ---------------- | --------------------------------------------------------------- |
| LLM              | যে model লেখা বোঝে আর লেখে                                      |
| Token            | লেখার ছোট টুকরো, model এভাবেই গোনে আর দাম ধরে                    |
| RAG              | আগে খোঁজো, তারপর সেটা পড়ে উত্তর লেখাও                             |
| Embedding        | লেখার অর্থ, সংখ্যার তালিকা হিসেবে                                 |
| Passage / chunk  | লেখার একটা টুকরো, যা খোঁজা হয় আর model পড়ে                        |
| pgvector         | Postgres-এর extension, vector রাখে আর কাছেরটা খোঁজে              |
| HNSW             | কাছের vector তাড়াতাড়ি খোঁজার index; মাঝে মাঝে একটা মিস করতে পারে |
| Hybrid search    | অর্থ আর শব্দ, দুভাবে খোঁজা                                          |
| RRF              | দুই তালিকার স্থান মিলিয়ে এক তালিকা                                |
| Reranker         | প্রশ্ন আর টুকরো একসঙ্গে পড়ে ক্রম ঠিক করে, এমন model                  |
| Prompt injection | লেখার ভেতরে আদেশ লুকিয়ে model-কে ভুল পথে নেওয়া                    |
| Grounded         | যে উত্তর দেওয়া লেখা থেকে এসেছে, বানানো না                        |
| Eval             | উত্তরের মান মাপার পরীক্ষা                                         |
| Streaming        | লেখা যেমন আসে তেমন দেখানো                                       |
