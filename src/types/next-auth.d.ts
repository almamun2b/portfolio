import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    /** DB id of the Session row (not secret): "current device" in the UI. */
    sessionId: string;
    /** The role isn't here: the guards read it from the database, so a change counts at once. */
    user: { id: string } & DefaultSession["user"];
  }
}
