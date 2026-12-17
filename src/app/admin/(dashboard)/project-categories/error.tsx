"use client";

import { ErrorState } from "@/components/admin/error-state";

export default function ProjectCategoriesError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState {...props} title="Project categories could not load" />;
}
