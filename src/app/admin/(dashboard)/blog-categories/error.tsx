"use client";

import { ErrorState } from "@/components/admin/error-state";

export default function BlogCategoriesError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState {...props} title="Blog categories could not load" />;
}
