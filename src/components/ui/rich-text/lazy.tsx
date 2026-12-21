"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/misc";

export const RichTextEditorLazy = dynamic(
  () => import("./editor").then((m) => m.RichTextEditor),
  {
    ssr: false,
    loading: () => <Skeleton className="h-80" />,
  },
);
