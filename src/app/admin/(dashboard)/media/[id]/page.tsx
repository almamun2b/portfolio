import { ExternalLink } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DescriptionList } from "@/components/ui/description-list";
import { PageHeader } from "@/components/ui/page-header";
import type { MediaDetailDTO } from "@/lib/dto";
import { formatBytes } from "@/lib/files";
import { formatDateTime, formatDuration } from "@/lib/format";
import { KIND_LABELS } from "@/lib/media/rules";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { getMediaById } from "@/server/modules/media/media.service";
import { CopyLink } from "./_components/copy-link";
import { DeleteMedia } from "./_components/delete-media";
import { MediaDetailsForm } from "./_components/media-details-form";
import { MediaViewer } from "./_components/media-viewer";

export const metadata: Metadata = { title: "File details" };

const HREF = { post: "/admin/blogs", project: "/admin/projects" } as const;

function facts(media: MediaDetailDTO) {
  return [
    { term: "Type", value: `${KIND_LABELS[media.kind]} (${media.mimeType})` },
    { term: "Size", value: formatBytes(media.size) },
    ...(media.width && media.height
      ? [
          {
            term: "Dimensions",
            value: `${String(media.width)} × ${String(media.height)} px`,
          },
        ]
      : []),
    ...(media.duration === null
      ? []
      : [{ term: "Length", value: formatDuration(media.duration) }]),
    {
      term: "Who can open it",
      value:
        media.visibility === "PRIVATE"
          ? "Signed-in admins only"
          : "Anyone with the link",
    },
    { term: "Uploaded", value: formatDateTime(media.createdAt) },
    { term: "Uploaded by", value: media.uploadedBy ?? "A removed user" },
  ];
}

function Usage({ usage, visibility }: MediaDetailDTO) {
  const isPrivate = visibility === "PRIVATE";
  if (!usage.length)
    return (
      <p className="text-sm text-muted-foreground">
        {isPrivate
          ? "Private files can't be shown in posts or projects."
          : "Not used in any post or project."}
      </p>
    );
  return (
    <ul className="flex flex-col gap-2">
      {usage.map((item) => (
        <li key={item.id}>
          <Link
            href={`${HREF[item.type]}/${item.id}` as Route}
            className="flex items-center justify-between gap-3 rounded-2xl border border-border-strong px-4 py-3 text-sm transition-colors hover:border-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="min-w-0 truncate font-medium">{item.title}</span>
            <Badge variant="outline">
              {item.type === "post" ? "Blog post" : "Project"}
              {item.status === "DRAFT" ? ", draft" : ""}
            </Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function MediaDetailPage({
  params,
}: PageProps<"/admin/media/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const media = await getMediaById(id);
  if (!media) notFound();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={<span className="[overflow-wrap:anywhere]">{media.name}</span>}
        actions={
          <>
            <CopyLink url={media.url} />
            <a
              href={media.url}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              <ExternalLink aria-hidden="true" /> Open
              <span className="sr-only"> in a new tab</span>
            </a>
          </>
        }
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="flex flex-col gap-6">
          <MediaViewer media={media} />
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Where it is used</CardTitle>
            </CardHeader>
            <CardContent>
              <Usage {...media} />
            </CardContent>
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <MediaDetailsForm media={media} />
          <Card>
            <CardHeader className="pb-1">
              <CardTitle>File</CardTitle>
            </CardHeader>
            <CardContent>
              <DescriptionList items={facts(media)} />
            </CardContent>
          </Card>
          <DeleteMedia
            id={media.id}
            name={media.name}
            inUse={media.usage.length}
          />
        </div>
      </div>
    </div>
  );
}
