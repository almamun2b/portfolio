/** The port of the stand-in for Gemini (fake-gemini.ts). */
export const FAKE_GEMINI_PORT = 4401;

/** The assistant of the tested site: the stand-in answers, whatever keys the machine has, so a test never costs money. */
export const ASSISTANT_ENV = {
  GOOGLE_GENERATIVE_AI_API_KEY: "e2e",
  GOOGLE_GENERATIVE_AI_BASE_URL: `http://127.0.0.1:${String(FAKE_GEMINI_PORT)}`,
  OPENROUTER_API_KEY: "",
  CRON_SECRET: "e2e-cron-secret",
};
