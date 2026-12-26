"use client";

import { Save } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { SelectField, TextField } from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import type { UserDTO } from "@/lib/dto";
import { ROLE_LABELS, ROLES } from "@/lib/auth/permissions";
import { updateUserAction } from "@/server/modules/users/users.actions";

const loadSchema = () =>
  import("@/lib/schemas/users").then((m) => m.updateUserSchema);

export function EditUserForm({
  user,
  isSelf,
  onDone,
  onCancel,
}: {
  user: UserDTO;
  isSelf: boolean;
  onDone: () => void;
  onCancel: () => void;
}) {
  return (
    <ActionForm
      action={updateUserAction}
      schema={loadSchema}
      successMessage="User updated."
      onSuccess={onDone}
      className="flex flex-col gap-5"
      aria-label="Edit user"
    >
      <input type="hidden" name="id" value={user.id} />
      <TextField
        name="name"
        label="Full name"
        defaultValue={user.name ?? ""}
        autoComplete="off"
        required
      />
      <TextField
        name="email"
        label="Email"
        type="email"
        inputMode="email"
        defaultValue={user.email}
        autoComplete="off"
        required
      />
      <SelectField
        name="role"
        label="Role"
        defaultValue={user.role}
        hint={
          isSelf
            ? "Another admin has to change your role."
            : "Editors manage the content and the inbox, but not users, the audit log or file storage."
        }
        options={ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }))}
        required
        disabled={isSelf}
      />
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pendingLabel="Saving">
          <Save aria-hidden="true" /> Save changes
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
