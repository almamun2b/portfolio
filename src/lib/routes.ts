import type { Route } from "next";

/** Typed href for a case study (dynamic routes can't be inferred from a string). */
export const projectHref = (slug: string) => `/projects/${slug}` as Route;
