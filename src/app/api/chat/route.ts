export {
  askRoute as POST,
  chatStateRoute as GET,
  forgetRoute as DELETE,
  rateRoute as PATCH,
} from "@/server/modules/assistant/assistant.controller";

/** Seconds: an answer gets 45, and the search before it a few. */
export const maxDuration = 60;
