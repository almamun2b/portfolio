# Vercel setup: কোথায় গিয়ে কী করতে হবে

এই site Vercel-এ চালাতে যা যা লাগে, ধাপে ধাপে। Vercel-এর button ও menu-র নাম ইংরেজিতেই রাখা হয়েছে, যাতে screen-এর সাথে মেলে। নামগুলো Vercel-এর official docs থেকে নেওয়া (ডিসেম্বর ২০২৬)।

> এই file GitHub-এ যায়। এখানে কখনো আসল password, token বা database URL লিখবেন না।

## এক নজরে

**যে env লাগবেই**

| Env               | কেন লাগে                               | মান কোথা থেকে পাবেন                                                          | না দিলে কী হয়                                               |
| ----------------- | -------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `DATABASE_URL`    | site-এর সব data; build-এর সময়ও লাগে   | database provider-এর **pooled** connection string ([ধাপ ১](#ধাপ-১-database)) | build fail করে                                               |
| `DIRECT_URL`      | build-এর সময় table তৈরি বা বদলানো     | একই database-এর **direct** (non-pooled) string                               | `DATABASE_URL` ব্যবহার হয়; pooled হলে migration আটকাতে পারে |
| `AUTH_SECRET`     | admin-এর login session সুরক্ষিত রাখা   | নিজে বানাবেন ([ধাপ ২](#ধাপ-২-environment-variables))                         | `/admin`-এ login হয় না                                      |
| `AUTH_TRUST_HOST` | Vercel-এর পেছনে login চলার অনুমতি      | হুবহু `true` লিখবেন                                                          | `/admin`-এ login হয় না                                      |
| `SITE_URL`        | canonical link, sitemap, নিরাপদ cookie | live ঠিকানা, যেমন `https://portfolio-mamun.vercel.app`                       | link-গুলো `localhost` দেখায়                                 |

**Media upload চাইলে**

| Env                             | কেন লাগে                                         | মান কোথা থেকে পাবেন                                                                        |
| ------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `BLOB_READ_WRITE_TOKEN`         | public ছবি, video, document রাখা                 | Public Blob store connect করলে Vercel নিজে বসায় ([ধাপ ৩](#ধাপ-৩-media-র-জন্য-blob-store)) |
| `BLOB_PRIVATE_READ_WRITE_TOKEN` | optional: শুধু admin খুলতে পারে এমন private file | Private Blob store connect করলে Vercel নিজে বসায়                                          |

**Vercel-এ দেবেন না**

| Env                        | কারণ                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| `SEED_ADMIN_*`             | শুধু প্রথম admin বানানোর সময় আপনার computer-এ লাগে ([ধাপ ৪](#ধাপ-৪-প্রথম-admin-ও-শুরুর-content)) |
| `MEDIA_LOCAL_DIR`          | শুধু local-এর জন্য; Vercel-এ এটা কাজ করে না                                                       |
| `NODE_ENV`, `VERCEL_ENV`   | Next.js ও Vercel নিজে বসায়                                                                       |
| `CI`, `E2E_*`, `CAPTURE_*` | শুধু test ও screenshot-এর জন্য                                                                    |

## আপনার site আগে থেকেই live থাকলে

সব আবার করতে হবে না। শুধু এগুলো:

1. **Settings → Environment Variables** খুলে উপরের পাঁচটা দরকারি env আছে কিনা মিলিয়ে নিন।
2. **Preview** environment-এর `DATABASE_URL` ও `DIRECT_URL` যেন Production-এর database-এ না যায়, দেখে নিন ([কারণ নিচে](#preview-এর-জন্য-আলাদা-database))।
3. [ধাপ ৩](#ধাপ-৩-media-র-জন্য-blob-store) করে Blob store যুক্ত করুন।
4. [ধাপ ৫](#ধাপ-৫-deploy) অনুযায়ী নতুন করে deploy দিন। Media-র table build-এর সময় নিজেই তৈরি হবে।

## ধাপ ১: Database

PostgreSQL লাগবে, যেখানে `citext` extension চলে। Neon ও Prisma Postgres দুটোই চলে।

1. Vercel dashboard-এ project খুলুন, তারপর বাঁ পাশের **Storage**।
2. **Create Storage** (বা **Create Database**) থেকে provider বাছুন।
3. Region হিসেবে আপনার Vercel function যে region-এ চলে সেটাই নিন, না হলে প্রতিটা query ধীর হবে। Function-এর region দেখা যায় **Settings → Functions**-এ।
4. Project-এ connect করুন।

Provider নিজে কিছু env বসায়, কিন্তু নাম সবসময় আমাদের app-এর নামের সাথে মেলে না:

| আমাদের app চায়         | Neon যা দেয়            | Prisma Postgres যা দেয় |
| ----------------------- | ----------------------- | ----------------------- |
| `DATABASE_URL` (pooled) | `DATABASE_URL`          | `DATABASE_URL_POOLED`   |
| `DIRECT_URL` (direct)   | `DATABASE_URL_UNPOOLED` | `DATABASE_URL`          |

- **Neon:** `DATABASE_URL` ঠিক আছে। শুধু `DIRECT_URL` নামে নতুন env বানিয়ে `DATABASE_URL_UNPOOLED`-এর মান বসান।
- **Prisma Postgres:** এদের `DATABASE_URL` আসলে direct। ওটার মান `DIRECT_URL` নামে বসান। Pooled string-টা `DATABASE_URL`-এ লাগবে, কিন্তু integration-এর env বদলানো ঠিক না। তাই integration দিয়ে connect না করে Prisma Console থেকে দুটো string নিয়ে দুটো env হাতে বসানোই সহজ।
- **Provider একটাই string দিলে:** দুটোতেই সেটা বসান।

### Preview-এর জন্য আলাদা database

প্রতিটা build, **preview build-ও**, চলার সময় database-এ migration চালায়। তাই কোনো branch push করলে তার preview build-ও database বদলাতে পারে। Preview আর Production একই database ব্যবহার করলে অসম্পূর্ণ কাজ live data বদলে দিতে পারে।

- **Neon:** connect করার সময় **Create database branch for deployment**-এ **Preview** টিক দিন। তখন প্রতিটা git branch-এর জন্য আলাদা database copy হয়। তবে integration শুধু নিজের env বদলায়, আপনার হাতে বসানো `DIRECT_URL` না। তাই Preview-তে `DIRECT_URL` **দেবেন না**; তখন migration `DATABASE_URL` দিয়ে, মানে ঠিক ওই branch-এর database-এই চলবে। Pooled string দিয়ে migration সাধারণত চলে; কোনো preview build migration-এ আটকালে নিচের আলাদা database-এর পথটা নিন।
- **অন্য provider:** দ্বিতীয় একটা database বানিয়ে তার URL দুটো শুধু **Preview**-তে বসান।

## ধাপ ২: Environment variables

1. Project → **Settings → Environment Variables**।
2. **Add New**-এ নাম ও মান লিখুন।
3. কোন environment-এ যাবে বাছুন: **Production**, **Preview**, বা দুটোই।
4. গোপন জিনিসের জন্য type **Secret** বাছুন। Secret একবার save করলে মান আর দেখা যায় না, তাই নিজের password manager-এ রেখে দিন।
5. **Save** চাপুন।

| Env               | Type   | Production                           | Preview                                          |
| ----------------- | ------ | ------------------------------------ | ------------------------------------------------ |
| `DATABASE_URL`    | Secret | live database, pooled                | আলাদা database, pooled                           |
| `DIRECT_URL`      | Secret | live database, direct                | আলাদা database, direct (Neon branching হলে খালি) |
| `AUTH_SECRET`     | Secret | নিজে বানানো                          | আলাদা আরেকটা                                     |
| `AUTH_TRUST_HOST` | Config | `true`                               | `true`                                           |
| `SITE_URL`        | Config | `https://portfolio-mamun.vercel.app` | একই মান                                          |

`AUTH_SECRET` বানাতে terminal-এ এটা চালান, যা আসবে সেটাই মান (কমপক্ষে ৩২ অক্ষর লাগে):

```bash
openssl rand -base64 48
```

`SITE_URL` অবশ্যই `https://` দিয়ে শুরু হবে। নিজের domain যোগ করলে এটা বদলে আবার deploy দিন।

## ধাপ ৩: Media-র জন্য Blob store

Vercel-এর নিজের disk স্থায়ী না, তাই upload করা file Vercel Blob-এ থাকে।

**Public store (upload-এর জন্য লাগবেই)**

1. Project → **Storage → Create Storage → Blob → Continue**।
2. Access: **Public**। পরে বদলানো যায় না, তাই খেয়াল করুন।
3. একটা নাম দিন, যেমন `portfolio-media`।
4. **Add a read-write token env var to this connection**-এ **টিক দিন**। এটা default-এ বন্ধ থাকে, আর এটা ছাড়া আমাদের upload চলবে না।
5. **Custom Environment Variable Prefix** বদলাবেন না।
6. **Create**। এতে `BLOB_READ_WRITE_TOKEN` নিজেই বসে যাবে।

**Private store (optional)**

শুধু admin খুলতে পারে এমন file রাখতে চাইলে আরেকটা store বানান। সব একই, শুধু দুটো তফাত:

- Access: **Private**
- **Custom Environment Variable Prefix**: `BLOB_PRIVATE`

তাহলে নামটা হবে `BLOB_PRIVATE_READ_WRITE_TOKEN`। এই নাম হুবহু না মিললে private upload বন্ধ থাকবে। এটা না বানালেও public upload ঠিকই চলবে।

Token-টা local `.env`-এ বসানোর দরকার নেই। না বসালে local-এর upload আপনার computer-এর `.media` folder-এই থাকে, live store-এ যায় না।

Hobby plan-এ Blob-এর একটা মাসিক সীমা আছে। পার হলে টাকা কাটে না, কিন্তু ৩০ দিন Blob বন্ধ থাকে। বর্তমান সীমা: [Vercel Blob pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing)।

## ধাপ ৪: প্রথম admin ও শুরুর content

Build table বানায়, কিন্তু admin user বা project বসায় না। একদম নতুন database হলে **প্রথম deploy-এর আগে** এটা একবার আপনার computer থেকে করুন। Live database-এ আগে থেকে admin থাকলে এই ধাপ বাদ দিন।

1. Project folder-এ `.env.vercel` নামে একটা file বানান (git এটা ধরে না):

   ```ini
   DATABASE_URL="live database-এর pooled string"
   DIRECT_URL="live database-এর direct string"
   SEED_ADMIN_EMAIL="আপনার email"
   SEED_ADMIN_NAME="আপনার নাম"
   SEED_ADMIN_PASSWORD="একটা শক্ত password"
   ```

   URL-এর চারপাশের quote রাখতে হবে। File-এর নাম `.env.production` দেবেন না: তাহলে local build-ও live database ধরবে।

2. Table বানান:

   ```bash
   (set -a; . ./.env.vercel; set +a; pnpm db:migrate:deploy)
   ```

   শুরুতে database-এর নাম ও ঠিকানা দেখায়। `localhost` দেখালে থামুন, file-এর মান ঠিক নেই।

3. Admin ও content বসান:

   ```bash
   (set -a; . ./.env.vercel; set +a; pnpm db:seed)
   ```

   আবার চালালেও আগের admin বা আপনার edit করা content বদলায় না।

4. কাজ শেষে `.env.vercel` মুছে ফেলুন, আর প্রথম login-এর পর **Account** থেকে password বদলান।

Live database-এ কখনো `prisma migrate reset` বা `db push --force-reset` চালাবেন না, সব data মুছে যাবে।

## ধাপ ৫: Deploy

Env বদলালে পুরনো deployment-এ তার প্রভাব পড়ে না, তাই **প্রতিবার নতুন deploy লাগে**।

- **শুধু env বদলেছেন:** **Deployments** → সবচেয়ে নতুনটার **⋯** → **Redeploy**।
- **নতুন code:** `main` branch-এ merge করলে নিজেই live হয়। অন্য branch push করলে শুধু preview তৈরি হয়।

Build Command বদলানোর দরকার নেই। Default `pnpm build`-ই migration চালিয়ে site বানায়।

**Node version:** `package.json`-এ `>=22.22.1` লেখা, তাই Vercel তার সবচেয়ে নতুন version (এখন 26) নেয়। Local ও GitHub Actions-এ চলে 24। Vercel-এও 24 চাইলে `engines.node` বদলে `24.x` করতে হবে।

## ধাপ ৬: ঠিক আছে কিনা দেখা

- [ ] Home, `/projects` ও `/blog` খোলে, project দেখা যায়।
- [ ] `/sitemap.xml`-এর link-গুলো `SITE_URL` দিয়ে শুরু, `localhost` দিয়ে না।
- [ ] `/admin/sign-in`-এ login হয়।
- [ ] **Media**-তে একটা ছোট ছবি upload হয় ও খোলে।
- [ ] **Media**-তে ৫ MB-র বেশি একটা file upload হয়। (File সরাসরি Blob-এ যায়, তাই Vercel-এর 4.5 MB সীমা লাগার কথা না।)
- [ ] Upload করা test file মুছে ফেলা যায়।
- [ ] Contact form-এর message **Inbox**-এ আসে।

## সমস্যা হলে

| যা দেখছেন                                    | সম্ভাব্য কারণ ও সমাধান                                                                                |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Build-এ `DATABASE_URL is not set`            | Env-টা ওই environment-এ (Production/Preview) দেওয়া হয়নি                                             |
| Build-এ `P1001: Can't reach database server` | Database URL ভুল, বা provider-এ database বন্ধ                                                         |
| Build migration-এ আটকে থাকে বা fail করে      | `DIRECT_URL`-এ pooled string বসানো; direct string দিন                                                 |
| Build-এ `Invalid environment variables`      | ওই লাইনের নিচেই কোন env ভুল লেখা থাকে; যেমন `AUTH_SECRET` ৩২ অক্ষরের কম                               |
| Login হয় না, log-এ `UntrustedHost`          | `AUTH_TRUST_HOST=true` নেই                                                                            |
| Login হয় না, log-এ `MissingSecret`          | `AUTH_SECRET` নেই                                                                                     |
| `Too many sign-in attempts`                  | অনেকবার চেষ্টা হয়েছে; ১৫ মিনিট পর আবার করুন                                                          |
| Media page বলছে storage set up হয়নি         | `BLOB_READ_WRITE_TOKEN` নেই; ধাপ ৩-এর read-write token-এ টিক দেওয়া হয়নি, বা পরে deploy দেওয়া হয়নি |
| Private option বন্ধ                          | Private store নেই, বা prefix হুবহু `BLOB_PRIVATE` না                                                  |
| Env ঠিক করেছি, তবু বদলায়নি                  | নতুন করে deploy দেওয়া হয়নি                                                                          |

Log দেখতে: project → **Logs**। Build-এর log: **Deployments** → ওই deployment → **Build Logs**।

## যা নিজে থেকে live-এ যাবে না

Local ও live-এর database আলাদা, storage-ও আলাদা। Local admin-এ যে post, project-এর edit বা ছবি আছে, code push করলে সেগুলো live-এ যায় না। ওগুলো live admin-এ আবার দিতে হবে।
