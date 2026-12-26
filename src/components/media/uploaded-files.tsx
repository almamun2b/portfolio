"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TRow } from "@/components/ui/table";
import type { MediaDTO } from "@/lib/dto";
import { formatBytes } from "@/lib/files";
import { EditMediaDialog } from "./edit-media-dialog";
import { MediaThumb } from "./media-thumb";

const NONE = "—";

/** "1200 × 800", or null for a file without a size on the screen. */
const pixels = ({ width, height }: MediaDTO) =>
  width && height ? `${String(width)} × ${String(height)}` : null;

function FileRow({ media, onEdit }: { media: MediaDTO; onEdit: () => void }) {
  return (
    <TRow>
      <TD className="px-3 py-2">
        <div className="flex items-center gap-3">
          <MediaThumb
            media={media}
            sizes="3rem"
            bare
            className="w-10 shrink-0 rounded-lg"
          />
          <div className="min-w-0">
            <p className="truncate font-medium" title={media.name}>
              {media.name}
            </p>
            <p
              className="truncate text-xs text-muted-foreground"
              title={media.fileName}
            >
              {media.fileName}
            </p>
            {/* A phone has no room for the columns. */}
            <p className="truncate text-xs text-muted-foreground sm:hidden">
              {[pixels(media), formatBytes(media.size)]
                .filter(Boolean)
                .join(", ")}
            </p>
            {media.alt ? (
              <p className="truncate text-xs text-muted-foreground sm:hidden">
                {media.alt}
              </p>
            ) : null}
          </div>
        </div>
      </TD>
      <TD className="hidden px-3 py-2 text-muted-foreground sm:table-cell">
        <p className="truncate" title={media.alt ?? undefined}>
          {media.alt ?? NONE}
        </p>
      </TD>
      <TD className="hidden px-3 py-2 whitespace-nowrap text-muted-foreground tabular-nums sm:table-cell">
        {pixels(media) ?? NONE}
      </TD>
      <TD className="hidden px-3 py-2 whitespace-nowrap text-muted-foreground tabular-nums sm:table-cell">
        {formatBytes(media.size)}
      </TD>
      <TD className="px-3 py-2 text-right">
        <Button
          size="xs"
          variant="outline"
          aria-label={`Edit ${media.fileName}`}
          onClick={onEdit}
        >
          <Pencil aria-hidden="true" />
          <span className="max-sm:sr-only">Edit</span>
        </Button>
      </TD>
    </TRow>
  );
}

/** The files that just arrived, one row each, with a window to edit it. */
export function UploadedFiles({
  files,
  onChange,
}: {
  files: MediaDTO[];
  onChange: (media: MediaDTO) => void;
}) {
  const [editing, setEditing] = useState<MediaDTO | null>(null);
  if (!files.length) return null;
  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-border-strong">
        <Table aria-label="Uploaded files" className="table-fixed">
          <THead className="static">
            <tr role="row">
              <TH className="h-9 px-3">File</TH>
              <TH className="hidden h-9 w-34 px-3 sm:table-cell">
                Description
              </TH>
              <TH className="hidden h-9 w-26 px-3 sm:table-cell">Dimensions</TH>
              <TH className="hidden h-9 w-20 px-3 sm:table-cell">Size</TH>
              <TH className="h-9 w-16 px-3 sm:w-24">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {files.map((media) => (
              <FileRow
                key={media.id}
                media={media}
                onEdit={() => {
                  setEditing(media);
                }}
              />
            ))}
          </TBody>
        </Table>
      </div>
      {editing ? (
        <EditMediaDialog
          media={editing}
          onSaved={(saved) => {
            onChange(saved);
            setEditing(saved);
          }}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
    </>
  );
}
