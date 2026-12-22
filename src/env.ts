import { z } from "zod";
import { PASSWORD_MIN } from "./lib/auth/password-params";

const blankToUndefined = (value: unknown) => (value === "" ? undefined : value);

const optionalText = z.preprocess(
  blankToUndefined,
  z.string().min(1).optional(),
);
// "true"/"false" (also 1/0, yes/no); unset or blank is false.
const flag = z.preprocess(blankToUndefined, z.stringbool().default(false));

const schema = z.object({
  DATABASE_URL: z.string().trim().min(1).optional(),
  DIRECT_URL: z.string().trim().min(1).optional(),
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
  SITE_URL: z
    .url()
    .default("http://localhost:3000")
    .transform((url) => url.replace(/\/+$/, "")),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  // Media library. A token means Vercel Blob; without one, files go to the
  // folder MEDIA_LOCAL_DIR (development and CI only, see core/storage).
  BLOB_READ_WRITE_TOKEN: optionalText,
  // A second store, created as private, for files only admins may open.
  BLOB_PRIVATE_READ_WRITE_TOKEN: optionalText,
  MEDIA_LOCAL_DIR: optionalText,
  // Set by Vercel itself; empty everywhere else.
  VERCEL_ENV: z.preprocess(
    blankToUndefined,
    z.enum(["production", "preview", "development"]).optional(),
  ),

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
  DIRECT_URL: process.env.DIRECT_URL,
  AUTH_SECRET: process.env.AUTH_SECRET,
  AUTH_TRUST_HOST: process.env.AUTH_TRUST_HOST,
  SITE_URL: process.env.SITE_URL,
  NODE_ENV: process.env.NODE_ENV,
  BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
  BLOB_PRIVATE_READ_WRITE_TOKEN: process.env.BLOB_PRIVATE_READ_WRITE_TOKEN,
  MEDIA_LOCAL_DIR: process.env.MEDIA_LOCAL_DIR,
  VERCEL_ENV: process.env.VERCEL_ENV,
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
