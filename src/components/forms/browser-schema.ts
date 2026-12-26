import { config, type ZodType } from "zod";

// Loaded with the first schema a form needs. Zod would compile its checks with
// `new Function`, which the site's Content-Security-Policy refuses.
config({ jitless: true });

export type LoadSchema = () => Promise<ZodType>;
