/** The port of the stand-in for the models (fake-models.ts). */
export const FAKE_MODELS_PORT = 4401;

/** The assistant of the tested site: the stand-in answers, whatever keys its database has, so a test never costs money. */
export const ASSISTANT_ENV = {
  AI_BASE_URL: `http://127.0.0.1:${String(FAKE_MODELS_PORT)}`,
  CRON_SECRET: "e2e-cron-secret",
};
