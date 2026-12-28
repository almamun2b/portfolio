import { z } from "zod";
import { PASSWORD_MIN } from "./lib/auth/password-params";
import { MEDIA_DRIVERS } from "./lib/media/storage-config";

const blankToUndefined = (value: unknown) => (value === "" ? undefined : value);

const optionalText = z.preprocess(
  blankToUndefined,
  z.string().min(1).optional(),
);
// "true"/"false" (also 1/0, yes/no); unset or blank is false.
const flag = z.preprocess(blankToUndefined, z.stringbool().default(false));

/** Pasted: a stray space or line break is not part of it. */
const secret = z.preprocess(
  (value) => blankToUndefined(typeof value === "string" ? value.trim() : value),
  z.string().optional(),
);

const schema = z.object({
  DATABASE_URL: z.string().trim().min(1).optional(),
  DATABASE_URL_UNPOOLED: z.string().trim().min(1).optional(),
  AUTH_SECRET: z.preprocess(
    blankToUndefined,
    z.string().trim().min(32).optional(),
  ),
  AUTH_TRUST_HOST: z.preprocess(
    blankToUndefined,
    z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
  ),
  // How many proxies of yours stand in front of the app, off Vercel. Decides
  // which entry of x-forwarded-for is the visitor (src/lib/client-ip.ts).
  TRUSTED_PROXIES: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(1).max(5).default(1),
  ),
  SITE_URL: z
    .url()
    .default("http://localhost:3000")
    .transform((url) => url.replace(/\/+$/, "")),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  // Media library: where uploads are kept (src/lib/media/storage-config.ts).
  // Unset means the Blob store on Vercel and the folder everywhere else.
  MEDIA_DRIVER: z.preprocess(
    blankToUndefined,
    z.enum(MEDIA_DRIVERS).optional(),
  ),
  // disk: a relative folder starts at the project folder.
  MEDIA_LOCAL_DIR: z.preprocess(
    blankToUndefined,
    z.string().trim().min(1).default("media"),
  ),
  // This project's folder in a cloud store, which other projects may use too.
  // Unset means public/ and private/ sit at the top of the store.
  // On disk MEDIA_LOCAL_DIR is that folder.
  MEDIA_PREFIX: z.preprocess(
    blankToUndefined,
    z
      .string()
      .regex(
        /^(?!(?:tmp|public|private)$)[a-z][a-z0-9-]{0,30}$/,
        "Use small letters, numbers and dashes, and not tmp, public or private.",
      )
      .default(""),
  ),
  // vercel-blob: one store, created as Private. Vercel sets the id; the token
  // is for running anywhere else.
  BLOB_STORE_ID: optionalText,
  BLOB_READ_WRITE_TOKEN: optionalText,
  CLOUDINARY_URL: z.preprocess(
    blankToUndefined,
    z
      .string()
      .trim()
      .regex(
        /^cloudinary:\/\/[^:@/\s<>]+:[^:@/\s<>]+@[\w-]+$/,
        "Copy it from Cloudinary: cloudinary://API_KEY:API_SECRET@CLOUD_NAME",
      )
      .optional(),
  ),
  // Set by Vercel itself; empty everywhere else.
  VERCEL_ENV: z.preprocess(
    blankToUndefined,
    z.enum(["production", "preview", "development"]).optional(),
  ),

  // The assistant's models and their keys are not here: Settings › AI models.
  // Vercel sends it with the daily job (vercel.json).
  CRON_SECRET: secret,
  // Tests only: the stand-in for the companies' models, instead of them all.
  AI_BASE_URL: z.preprocess(blankToUndefined, z.url().optional()),

  SEED_ADMIN_EMAIL: z.preprocess(
    blankToUndefined,
    z.string().trim().toLowerCase().min(1).default("admin@example.com"),
  ),
  SEED_ADMIN_NAME: z.preprocess(
    blankToUndefined,
    z.string().trim().min(1).default("Site Admin"),
  ),
  SEED_ADMIN_PASSWORD: z.preprocess(
    blankToUndefined,
    z.string().min(PASSWORD_MIN).optional(),
  ),
  SEED_ADMIN_RESET: flag,

  // Tooling only: Playwright (playwright.config.ts, tests/e2e), the
  // screenshot script (scripts/capture-screenshots.ts), and CI.
  CI: flag,
  E2E_BASE_URL: z.preprocess(
    blankToUndefined,
    z.string().trim().min(1).optional(),
  ),
  E2E_ADMIN_EMAIL: optionalText,
  E2E_ADMIN_PASSWORD: optionalText,
  CAPTURE_EMAIL: optionalText,
  CAPTURE_PASSWORD: optionalText,
});

const parsed = schema.safeParse({
  DATABASE_URL: process.env.DATABASE_URL,
  DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED,
  AUTH_SECRET: process.env.AUTH_SECRET,
  AUTH_TRUST_HOST: process.env.AUTH_TRUST_HOST,
  TRUSTED_PROXIES: process.env.TRUSTED_PROXIES,
  SITE_URL: process.env.SITE_URL,
  NODE_ENV: process.env.NODE_ENV,
  MEDIA_DRIVER: process.env.MEDIA_DRIVER,
  MEDIA_LOCAL_DIR: process.env.MEDIA_LOCAL_DIR,
  MEDIA_PREFIX: process.env.MEDIA_PREFIX,
  BLOB_STORE_ID: process.env.BLOB_STORE_ID,
  BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
  CLOUDINARY_URL: process.env.CLOUDINARY_URL,
  VERCEL_ENV: process.env.VERCEL_ENV,
  CRON_SECRET: process.env.CRON_SECRET,
  AI_BASE_URL: process.env.AI_BASE_URL,
  SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL,
  SEED_ADMIN_NAME: process.env.SEED_ADMIN_NAME,
  SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD,
  SEED_ADMIN_RESET: process.env.SEED_ADMIN_RESET,
  CI: process.env.CI,
  E2E_BASE_URL: process.env.E2E_BASE_URL,
  E2E_ADMIN_EMAIL: process.env.E2E_ADMIN_EMAIL,
  E2E_ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD,
  CAPTURE_EMAIL: process.env.CAPTURE_EMAIL,
  CAPTURE_PASSWORD: process.env.CAPTURE_PASSWORD,
});

if (!parsed.success) {
  throw new Error(
    `Invalid environment variables:\n${z.prettifyError(parsed.error)}`,
  );
}

export const env = parsed.data;
