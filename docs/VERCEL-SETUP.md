# Vercel setup: কোথায় গিয়ে কী করতে হবে

এই site Vercel-এ চালাতে যা যা লাগে, ধাপে ধাপে। Vercel-এর button ও menu-র নাম ইংরেজিতেই রাখা হয়েছে, যাতে screen-এর সাথে মেলে। নামগুলো Vercel-এর official docs থেকে নেওয়া (ডিসেম্বর ২০২৬)।

> এই file GitHub-এ যায়। এখানে কখনো আসল password, token বা database URL লিখবেন না।

## এক নজরে

**যে env লাগবেই**

| Env                     | কেন লাগে                               | মান কোথা থেকে পাবেন                                                          | না দিলে কী হয়                                              |
| ----------------------- | -------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`          | site-এর সব data; build-এর সময়ও লাগে    | database provider-এর **pooled** connection string ([ধাপ ১](#ধাপ-১-database)) | build fail করে                                             |
| `DATABASE_URL_UNPOOLED` | build-এর সময় table তৈরি বা বদলানো      | একই database-এর **direct** (non-pooled) string; Neon connect করলে নিজেই বসে  | `DATABASE_URL` ব্যবহার হয়; pooled হলে migration আটকাতে পারে |
| `AUTH_SECRET`           | admin-এর login session সুরক্ষিত রাখা     | নিজে বানাবেন ([ধাপ ২](#ধাপ-২-environment-variables))                         | `/admin`-এ login হয় না                                     |
| `AUTH_TRUST_HOST`       | Vercel-এর পেছনে login চলার অনুমতি       | হুবহু `true` লিখবেন                                                            | `/admin`-এ login হয় না                                     |
| `SITE_URL`              | canonical link, sitemap, নিরাপদ cookie | live ঠিকানা, যেমন `https://portfolio-mamun.vercel.app`                       | link-গুলো `localhost` দেখায়                                 |

**Media upload চাইলে**

| Env             | কেন লাগে                                                     | মান কোথা থেকে পাবেন                                                                           |
| --------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `BLOB_STORE_ID` | public ও private সব file কোন store-এ, তা বলে                 | **Private** Blob store connect করলে Vercel নিজে বসায় ([ধাপ ৩](#ধাপ-৩-media-র-জন্য-blob-store)) |
| `MEDIA_PREFIX`  | store-এর ভিতরে এই project-এর folder; না দিলে file root-এ বসে | নিজে লিখবেন: `portfolio` ([গঠন](#storage-বদলানো-cloudinary-বা-নিজের-server))                  |

**AI assistant চাইলে**

| Env           | কেন লাগে                                  | মান কোথা থেকে পাবেন                  | না দিলে কী হয়                                     |
| ------------- | ----------------------------------------- | ------------------------------------ | ------------------------------------------------- |
| `CRON_SECRET` | দিনে একবার assistant-এর জ্ঞান মিলিয়ে নেওয়া | নিজে বানাবেন: `openssl rand -hex 32` | দৈনিক কাজটা চলে না; admin-এ save করলে তবু আপডেট হয় |

Model-এর API key env-এ লাগে না, admin-এর **Settings → AI models**-এ দিতে হয়। বাকি ধাপ [নিচে](#ai-assistant-চালু-করা)।

**Vercel-এ দেবেন না**

| Env                        | কারণ                                                                                                                                    |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `SEED_ADMIN_*`             | শুধু প্রথম admin বানানোর সময় আপনার computer-এ লাগে ([ধাপ ৪](#ধাপ-৪-প্রথম-admin-ও-শুরুর-content))                                              |
| `MEDIA_LOCAL_DIR`          | শুধু local ও VPS-এর জন্য; Vercel-এর disk স্থায়ী না                                                                                          |
| `MEDIA_DRIVER`             | না দিলেই ঠিক: Vercel-এ নিজে থেকে Blob ধরে, আর [অন্য storage](#storage-বদলানো-cloudinary-বা-নিজের-server) admin-এর Settings থেকে বাছা যায় |
| `NODE_ENV`, `VERCEL_ENV`   | Next.js ও Vercel নিজে বসায়                                                                                                              |
| `CI`, `E2E_*`, `CAPTURE_*` | শুধু test ও screenshot-এর জন্য                                                                                                             |

## আপনার site আগে থেকেই live থাকলে

সব আবার করতে হবে না। শুধু এগুলো:

1. **Settings → Environment Variables** খুলে উপরের পাঁচটা দরকারি env আছে কিনা মিলিয়ে নিন।
2. **Preview** environment-এর `DATABASE_URL` ও `DATABASE_URL_UNPOOLED` যেন Production-এর database-এ না যায়, দেখে নিন ([কারণ নিচে](#preview-এর-জন্য-আলাদা-database))।
3. আগে হাতে `DIRECT_URL` বসিয়ে থাকলে সেটা আর ব্যবহার হয় না। নতুন নাম `DATABASE_URL_UNPOOLED`; Neon connect করা থাকলে ওটা আগে থেকেই আছে। নতুন code live হয়ে গেলে `DIRECT_URL` মুছে দিন।
4. [ধাপ ৩](#ধাপ-৩-media-র-জন্য-blob-store) করে Blob store যুক্ত করুন। আগে Public store যুক্ত থাকলে ওখানেই লেখা আছে কী করবেন।
5. [ধাপ ৫](#ধাপ-৫-deploy) অনুযায়ী নতুন করে deploy দিন। Media-র table build-এর সময় নিজেই তৈরি হবে।

## ধাপ ১: Database

PostgreSQL লাগবে, যেখানে `citext` extension চলে। Neon ও Prisma Postgres দুটোই চলে।

1. Vercel dashboard-এ project খুলুন, তারপর বাঁ পাশের **Storage**।
2. **Create Storage** (বা **Create Database**) থেকে provider বাছুন।
3. Region হিসেবে আপনার Vercel function যে region-এ চলে সেটাই নিন, না হলে প্রতিটা query ধীর হবে। Function-এর region দেখা যায় **Settings → Functions**-এ।
4. Project-এ connect করুন।

Provider নিজে কিছু env বসায়:

| আমাদের app চায়                   | Neon যা দেয়             | Prisma Postgres যা দেয় |
| -------------------------------- | ----------------------- | ---------------------- |
| `DATABASE_URL` (pooled)          | `DATABASE_URL`          | `DATABASE_URL_POOLED`  |
| `DATABASE_URL_UNPOOLED` (direct) | `DATABASE_URL_UNPOOLED` | `DATABASE_URL`         |

- **Neon:** দুটো নামই হুবহু মেলে, তাই হাতে কিছু বসাতে হয় না। Connect করার সময় env-এর prefix দেবেন না, দিলে নাম বদলে যায়।
- **Prisma Postgres:** এদের `DATABASE_URL` আসলে direct। ওটার মান `DATABASE_URL_UNPOOLED` নামে বসান। Pooled string-টা `DATABASE_URL`-এ লাগবে, কিন্তু integration-এর env বদলানো ঠিক না। তাই integration দিয়ে connect না করে Prisma Console থেকে দুটো string নিয়ে দুটো env হাতে বসানোই সহজ।
- **Provider একটাই string দিলে:** দুটোতেই সেটা বসান।

### Preview-এর জন্য আলাদা database

প্রতিটা build, **preview build-ও**, চলার সময় database-এ migration চালায়। তাই কোনো branch push করলে তার preview build-ও database বদলাতে পারে। Preview আর Production একই database ব্যবহার করলে অসম্পূর্ণ কাজ live data বদলে দিতে পারে।

- **Neon:** connect করার সময় **Create database branch for deployment**-এ **Preview** টিক দিন। তখন প্রতিটা git branch-এর জন্য আলাদা database copy হয়, আর দুটো env-ই Neon নিজে ওই copy-র দিকে ঘুরিয়ে দেয়। তাই এই দুটো Preview-তে হাতে বসাবেন না।
- **অন্য provider:** দ্বিতীয় একটা database বানিয়ে তার URL দুটো শুধু **Preview**-তে বসান।

## ধাপ ২: Environment variables

1. Project → **Settings → Environment Variables**।
2. **Add New**-এ নাম ও মান লিখুন।
3. কোন environment-এ যাবে বাছুন: **Production**, **Preview**, বা দুটোই।
4. গোপন জিনিসের জন্য type **Secret** বাছুন। Secret একবার save করলে মান আর দেখা যায় না, তাই নিজের password manager-এ রেখে দিন।
5. **Save** চাপুন।

| Env                     | Type   | Production                             | Preview                                              |
| ----------------------- | ------ | -------------------------------------- | ---------------------------------------------------- |
| `DATABASE_URL`          | Secret | live database, pooled (Neon নিজে বসায়) | আলাদা database, pooled (Neon branching হলে নিজে বসে) |
| `DATABASE_URL_UNPOOLED` | Secret | live database, direct (Neon নিজে বসায়) | আলাদা database, direct (Neon branching হলে নিজে বসে) |
| `AUTH_SECRET`           | Secret | নিজে বানানো                            | আলাদা আরেকটা                                         |
| `AUTH_TRUST_HOST`       | Config | `true`                                 | `true`                                               |
| `SITE_URL`              | Config | `https://portfolio-mamun.vercel.app`   | একই মান                                              |
| `MEDIA_PREFIX`          | Config | `portfolio`                            | `portfolio`                                          |

`AUTH_SECRET` বানাতে terminal-এ এটা চালান, যা আসবে সেটাই মান (কমপক্ষে ৩২ অক্ষর লাগে):

```bash
openssl rand -base64 48
```

`SITE_URL` অবশ্যই `https://` দিয়ে শুরু হবে। নিজের domain যোগ করলে এটা বদলে আবার deploy দিন।

## ধাপ ৩: Media-র জন্য Blob store

Vercel-এর নিজের disk স্থায়ী না, তাই upload করা file Vercel Blob-এ থাকে। **একটাই store লাগে, আর সেটা Private।** Public ও private দুই ধরনের file-ই এতে থাকে।

### Public না Private: কোনটা বাছবেন?

"Public" কথাটা দুই জায়গায় দুই অর্থে আসে:

|                                             | মানে                               | কী বাছবেন                                         |
| ------------------------------------------- | ---------------------------------- | ------------------------------------------------- |
| **Store-এর access** (Vercel-এ বানানোর সময়)  | Vercel কি file সরাসরি সবাইকে দেবে? | সবসময় **Private** (Vercel-ও এটাই Recommended বলে) |
| **File-এর ধরন** (admin-এর upload window-তে) | আমাদের site কাকে দেখাবে?           | প্রতি file-এ আপনার ইচ্ছা                            |

- **Public file:** `/media/…/public/…` ঠিকানায় যে কেউ দেখে। Site নিজে store থেকে এনে দেয়, তারপর Vercel-এর CDN এক দিন মনে রাখে।
- **Private file:** `/media/…/private/…` ঠিকানা খুললে site আগে দেখে admin login করা আছে কিনা। না থাকলে 404।
- **Public store কেন না:** সেখানে ঠিকানা জানা যে কেউ file সরাসরি Vercel থেকে খুলতে পারে, আমাদের login যাচাইয়ের সুযোগই থাকে না। Public store দিলে আমাদের upload কাজই করবে না।

### Store বানানো

1. Project → **Storage → Create Storage → Blob → Continue**।
2. Access: **Private**। পরে বদলানো যায় না, তাই খেয়াল করুন।
3. একটা নাম দিন, যেমন `portfolio-media`।
4. **Add a read-write token env var to this connection**: শুধু live site-এর জন্য লাগে না। আপনার computer বা অন্য server থেকেও এই store ধরতে চাইলে টিক দিন।
5. **Custom Environment Variable Prefix** বদলাবেন না।
6. **Create**, তারপর [নতুন deploy](#ধাপ-৫-deploy)।

**আগে Public store connect করা থাকলে:** আগে ওই store-এর **Projects** tab থেকে এই project-এর connection সরান, তারপর উপরের ধাপগুলো করুন। না হলে দুই store একই নামের env বসাতে চায়। Store সরানোর পর নতুন code deploy না হওয়া পর্যন্ত live site-এ upload বন্ধ থাকতে পারে।

### Connect করলে কোন env আসে

| Env                       | কাজ                                                                                         | আমাদের লাগে?                                              |
| ------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `BLOB_STORE_ID`           | কোন store, তা বলে। Vercel-এর নিজের অল্প সময়ের token (OIDC) দিয়ে বাকিটা হয়, গোপন চাবি লাগে না | হ্যাঁ, Vercel-এ শুধু এটাই                                     |
| `BLOB_READ_WRITE_TOKEN`   | স্থায়ী চাবি; টিক দিলে আসে। একটা দিয়েই public ও private দুটোই চলে                              | শুধু Vercel-এর বাইরে (local, VPS)। এটা password-এর মতো গোপন |
| `BLOB_WEBHOOK_PUBLIC_KEY` | Vercel-এর পাঠানো খবর আসল কিনা মেলানো                                                        | না, থাকলেও ক্ষতি নেই                                       |

Local-এ token বসালেও upload আপনার computer-এর `media` folder-এই থাকে, যতক্ষণ না local admin-এর **Settings → File storage**-এ Vercel Blob বাছছেন। একই store বাছলে local ও live-এর file একই folder-এ থাকে, তবে কোন file কোন site-এর তা database-এ লেখা থাকে, তাই preview বা local থেকে live-এর file মোছা যায় না।

Hobby plan-এ Blob-এর একটা মাসিক সীমা আছে। পার হলে টাকা কাটে না, কিন্তু ৩০ দিন Blob বন্ধ থাকে। বর্তমান সীমা: [Vercel Blob pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing)।

## ধাপ ৪: প্রথম admin ও শুরুর content

Build table বানায়, কিন্তু admin user বা project বসায় না। একদম নতুন database হলে **প্রথম deploy-এর আগে** এটা একবার আপনার computer থেকে করুন। Live database-এ আগে থেকে admin থাকলে এই ধাপ বাদ দিন।

1. Project folder-এ `.env.vercel` নামে একটা file বানান (git এটা ধরে না):

   ```ini
   DATABASE_URL="live database-এর pooled string"
   DATABASE_URL_UNPOOLED="live database-এর direct string"
   SEED_ADMIN_EMAIL="আপনার email"
   SEED_ADMIN_NAME="আপনার নাম"
   SEED_ADMIN_PASSWORD="একটা শক্ত password"
   ```

   URL-এর চারপাশের quote রাখতে হবে। File-এর নাম `.env.production` দেবেন না: তাহলে local build-ও live database ধরবে।

2. Table বানান:

   ```bash
   (set -a; . ./.env.vercel; set +a; pnpm db:deploy)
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
- [ ] **Account** page-এর **Private image (test)**-এ একটা ছবি দিলে দেখা যায়, কিন্তু **Open its address**-এর link incognito window-তে 404 দেয়।
- [ ] **Media**-তে ৫ MB-র বেশি একটা file upload হয়। (File সরাসরি Blob-এ যায়, তাই Vercel-এর 4.5 MB সীমা লাগার কথা না।)
- [ ] Upload করা test file মুছে ফেলা যায়।
- [ ] Contact form-এর message **Inbox**-এ আসে।
- [ ] Assistant চালু করলে একটা প্রশ্নের উত্তর আসে, নিচে source-এর link থাকে।

## সমস্যা হলে

| যা দেখছেন                                              | সম্ভাব্য কারণ ও সমাধান                                                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Build-এ `DATABASE_URL is not set`                      | Env-টা ওই environment-এ (Production/Preview) দেওয়া হয়নি                                                      |
| Build-এ `P1001: Can't reach database server`           | Database URL ভুল, বা provider-এ database বন্ধ                                                                  |
| Build migration-এ আটকে থাকে বা fail করে                | `DATABASE_URL_UNPOOLED`-এ pooled string বসানো; direct string দিন                                             |
| Build-এ `Invalid environment variables`                | ওই লাইনের নিচেই কোন env ভুল লেখা থাকে; যেমন `AUTH_SECRET` ৩২ অক্ষরের কম                                        |
| Login হয় না, log-এ `UntrustedHost`                     | `AUTH_TRUST_HOST=true` নেই                                                                                   |
| Login হয় না, log-এ `MissingSecret`                     | `AUTH_SECRET` নেই                                                                                            |
| `Too many sign-in attempts`                            | অনেকবার চেষ্টা হয়েছে; ১৫ মিনিট পর আবার করুন                                                                    |
| Media page বলছে storage set up হয়নি                    | কোন env নেই সেটা ওখানেই লেখা থাকে; সাধারণত Blob store এই project-এ connect করা নেই, বা পরে deploy দেওয়া হয়নি |
| Upload-এ `Cannot use private access on a public store` | Store-টা Public; [ধাপ ৩](#ধাপ-৩-media-র-জন্য-blob-store) দেখে Private store বানান                             |
| Cloudinary-তে PDF খোলে না                              | Account-এ হয়তো PDF delivery বন্ধ; Cloudinary → **Settings → Security**-তে PDF ও ZIP delivery চালু করুন          |
| Env ঠিক করেছি, তবু বদলায়নি                              | নতুন করে deploy দেওয়া হয়নি                                                                                    |

Log দেখতে: project → **Logs**। Build-এর log: **Deployments** → ওই deployment → **Build Logs**।

## Storage বদলানো: Cloudinary বা নিজের server

নতুন file কোথায় যাবে সেটা admin-এর **Settings → File storage** থেকে বাছুন, সাথে সাথে চালু হয়। Site প্রতিটা file-এর জন্য মনে রাখে সেটা কোন storage-এ, তাই storage বদলালেও আগের file আগের জায়গা থেকেই খোলে। **এজন্য পুরনো storage-এর env মুছবেন না, যতক্ষণ সেখানে file আছে।**

Key এখানেই, মানে env-এ থাকে, dashboard-এ না। যে storage-এর env নেই, সেটা Settings-এ বাছা যায় না, আর কোনটা নেই তা লেখা থাকে। Settings-এ কখনো কিছু না বাছলে env-এর `MEDIA_DRIVER`, আর সেটাও না থাকলে নিচের default চলে।

| Storage       | কোথায়               | যা লাগে                                                  |
| ------------- | ------------------- | -------------------------------------------------------- |
| `vercel-blob` | Vercel-এ default    | `BLOB_STORE_ID`; Vercel-এর বাইরে `BLOB_READ_WRITE_TOKEN` |
| `disk`        | বাকি সবখানে default | কিছু না; অন্য folder চাইলে `MEDIA_LOCAL_DIR`               |
| `cloudinary`  | যেকোনো জায়গায়       | `CLOUDINARY_URL`                                         |

**Cloud-এ file যেখানে থাকে** (Vercel Blob ও Cloudinary দুটোতেই একই)

```text
portfolio/            MEDIA_PREFIX-এ যে নাম দেবেন
  public/2026/12/…    যে কেউ দেখতে পারে
  private/2026/12/…   শুধু login করা admin
  tmp/…               চলতে থাকা upload; যাচাই হলে সরে যায়, পড়ে থাকলে একদিন পরে মুছে যায়
```

`MEDIA_PREFIX` না দিলে `public`, `private` ও `tmp` সরাসরি storage-এর root-এ বসে।

একই Blob store বা Cloudinary account একাধিক project-এ চালালে প্রতিটায় আলাদা `MEDIA_PREFIX` দিন। নামটা পরে বদলালে নতুন deploy-এর পর **Settings → File storage → Sync** চাপুন, তাহলে আগের file নতুন folder-এ চলে আসে। ছবির link একই থাকে।

**যেভাবে বদলাবেন**

1. নতুন storage-এর env বসিয়ে নতুন করে deploy দিন।
2. **Settings → File storage** থেকে সেটা বাছুন। এখন থেকে নতুন file সেখানে যাবে। শুধু এটুকু চাইলে কাজ শেষ।

**পুরনো file-ও আনতে চাইলে** (যেমন পুরনো storage বন্ধ করবেন), একই জায়গায় **Sync** button চাপুন। দুই storage-এর env-ই লাগবে, আর শেষ না হওয়া পর্যন্ত page খোলা রাখুন। মাঝপথে থামলে আবার চাপুন, বাকিগুলো হবে।

Site যে storage-এ পৌঁছায় না (যেমন Vercel থেকে আপনার computer-এর disk), সেখান থেকে আনতে computer থেকে চালান, `DATABASE_URL` যেন live database-এর হয়:

```bash
pnpm media:copy --from vercel-blob --to cloudinary
```

প্রতিটা file copy হয়ে পুরোটা পৌঁছালে তবেই site ওটা নতুন জায়গা থেকে খোলে। কোনোটাই অন্য storage-এর পুরনো copy মোছে না, তাই পরে library থেকে file মুছলেও পুরনো storage-এর copy থেকে যায়। সব ছবি খুলছে দেখে তারপর পুরনো storage বন্ধ করুন।

**Cloudinary**

1. [cloudinary.com](https://cloudinary.com) → **Settings → API Keys** থেকে `CLOUDINARY_URL` নিন। দেখতে এমন: `cloudinary://API_KEY:API_SECRET@CLOUD_NAME`।
2. PDF এমনিতেই খোলে। কোনো account-এ না খুললে **Settings → Security**-তে PDF ও ZIP delivery চালু করুন।
3. Plan অনুযায়ী file size-এর সীমা আছে। পার হলে কারণটা upload window-তেই দেখায়।

**নিজের server (VPS), file disk-এ**

1. `MEDIA_LOCAL_DIR`-এ project folder-এর বাইরের একটা folder-এর পুরো path দিন, যেমন `/var/lib/portfolio/media`। তাহলে নতুন করে deploy করলেও file থেকে যায়। Site যে user দিয়ে চলে, ওই folder-এ তার লেখার অনুমতি লাগবে।
2. nginx শুরুতে ১ MB-র বেশি upload আটকায়। সবচেয়ে বড় video ১০০ MB, তাই server block-এ দিন:

   ```nginx
   client_max_body_size 110m;
   ```

3. Folder-টার backup রাখুন, database-এর backup-এ file থাকে না।
4. একাধিক server বা container চালালে disk চলবে না, কারণ একটার file অন্যটা দেখে না। তখন `vercel-blob` বা `cloudinary` নিন।

## AI assistant চালু করা

1. নতুন code deploy হওয়ার পরে `/admin/settings` → **AI models** খুলুন। যে company-র model চান তার **Add key** চেপে key দিন (key পাওয়ার link পাশেই আছে)। Key কখনো chat, commit বা screenshot-এ দেবেন না।
2. **Main model** আর চাইলে backup বাছুন, প্রতিটার পাশের **Test** চাপুন, "It works" দেখলে **Save models**। Google-এর key সাথে দেওয়া ভালো, অর্থ মিলিয়ে খোঁজা ওটা ছাড়া হয় না।
3. Database-এ `vector` (pgvector) extension লাগে। Neon আর Prisma Postgres-এ এটা আছে, আর build নিজেই চালু করার চেষ্টা করে। না পারলেও build ভাঙে না, assistant তখন শুধু শব্দ মিলিয়ে খোঁজে।
4. `/admin/settings` → **Assistant** খুলুন। **Search**-এ "no pgvector extension" দেখালে database provider-এর SQL editor-এ `CREATE EXTENSION vector;` চালান।
5. **Update knowledge** চাপুন। Google-এর free quota মিনিটে আর দিনে সীমিত, তাই page খোলা রাখলে সে নিজেই থেমে থেমে এগোয়। কতটা তৈরি আর কতটা বাকি সেটা ওখানেই দেখায়। দিনের quota শেষ হলে বাকিটা পরের দিনের কাজটা ধরে।
6. **Show Ask my assistant**-এ টিক দিয়ে save করুন, তারপর সাইটে গিয়ে একটা প্রশ্ন করুন।

Visitor-রা কী জিজ্ঞেস করছে সেটা দেখা যায় `/admin/assistant`-এ। দিনে মোট কত প্রশ্ন, সেটা **AI models** tab-এর **Questions a day** (শুরুতে ৩০০)। Free plan-এ প্রশ্ন আর লেখা company তাদের product ভালো করতে ব্যবহার করতে পারে।

- **Preview আর Production-এর database আলাদা হলে** key দুই জায়গার admin-এই দিতে হবে।
- **`AUTH_SECRET` মুছবেন না, বদলাবেনও না।** Key ওটা দিয়ে encrypt করা; বদলালে সব key আবার দিতে হয় (page নিজেই বলে দেবে)।
- **আগে env-এ দেওয়া থাকলে** `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENROUTER_API_KEY` আর `ASSISTANT_*` এখন আর পড়া হয় না। Settings-এ key দিয়ে **Test** সফল হওয়ার পরে Vercel থেকে মুছে দিন। `CRON_SECRET` রেখে দিন।

## যা নিজে থেকে live-এ যাবে না

Local ও live-এর database আলাদা, storage-ও আলাদা। Local admin-এ যে post, project-এর edit বা ছবি আছে, code push করলে সেগুলো live-এ যায় না। ওগুলো live admin-এ আবার দিতে হবে।
