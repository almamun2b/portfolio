"use client";

import { type ReactNode } from "react";
import { ActionForm } from "@/components/forms/action-form";
import {
  TextareaField,
  TextField,
  useFieldWiring,
} from "@/components/forms/form-fields";
import { Field } from "@/components/ui/field";
import { InputGroup } from "@/components/ui/input-group";
import { toast } from "@/components/ui/toast";
import type { MediaDTO, UpdatedMediaDTO } from "@/lib/dto";
import { updateMediaAction } from "@/server/modules/media/media.actions";

const loadSchema = () =>
  import("@/lib/schemas/media").then((m) => m.updateMediaSchema);

const NAME_HINT =
  "The end of its link. If another file has the name, a number is added.";

/** The file's name in its link. The extension follows the file, so it can't be typed. */
function FileNameField({ fileName }: { fileName: string }) {
  const { id, error, aria } = useFieldWiring("fileName", NAME_HINT);
  const dot = fileName.lastIndexOf(".");
  return (
    <Field id={id} label="File name" hint={NAME_HINT} error={error} required>
      <InputGroup
        {...aria}
        name="fileName"
        defaultValue={fileName.slice(0, dot)}
        after={fileName.slice(dot)}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        required
      />
    </Field>
  );
}

/**
 * The one form for a library file: what it is called, its name in the link and
 * its description. Used on the file's page and in the window that opens from
 * the library and after an upload.
 */
export function MediaForm({
  media,
  onSaved,
  className,
  children,
}: {
  media: MediaDTO;
  onSaved?: (media: MediaDTO) => void;
  className?: string;
  /** The row of buttons. */
  children: ReactNode;
}) {
  return (
    <ActionForm<UpdatedMediaDTO>
      action={updateMediaAction}
      schema={loadSchema}
      onSuccess={(saved) => {
        // The name can differ from the one that was typed.
        toast.success(
          saved.moved ? `Saved as ${saved.fileName}.` : "File details saved.",
        );
        onSaved?.(saved);
      }}
      aria-label="File details"
      className={className}
    >
      <input type="hidden" name="id" value={media.id} />
      <TextField
        name="name"
        label="Name"
        hint="What the library calls it, in any language."
        defaultValue={media.name}
        autoComplete="off"
        data-autofocus=""
        required
      />
      <FileNameField key={media.fileName} fileName={media.fileName} />
      {media.kind === "DOCUMENT" ? null : (
        <TextareaField
          name="alt"
          label={
            media.kind === "IMAGE"
              ? "Description (alt text)"
              : "Description (optional)"
          }
          hint="Read aloud to people who can't see it. Places that already use the file keep their own text."
          defaultValue={media.alt ?? ""}
          maxLength={300}
          rows={2}
          className="min-h-0"
        />
      )}
      {children}
    </ActionForm>
  );
}
