"use client";

import { UserPlus } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import {
  PasswordField,
  SelectField,
  TextField,
} from "@/components/forms/form-fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, ROLES } from "@/lib/auth/permissions";
import { createUserAction } from "@/server/modules/users/users.actions";

const loadSchema = () =>
  import("@/lib/schemas/users").then((m) => m.createUserSchema);

export function CreateUserForm({
  onDone,
  onCancel,
}: {
  onDone: () => void;
  onCancel: () => void;
}) {
  return (
    <ActionForm
      action={createUserAction}
      schema={loadSchema}
      successMessage="User created."
      onSuccess={onDone}
      className="flex flex-col gap-5"
      aria-label="Add user"
    >
      <TextField name="name" label="Full name" autoComplete="off" required />
      <TextField
        name="email"
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="off"
        required
      />
      <SelectField
        name="role"
        label="Role"
        defaultValue="EDITOR"
        hint="Editors manage the content and the inbox, but not users, the audit log or file storage."
        options={ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }))}
        required
      />
      <PasswordField
        name="password"
        label="Password"
        autoComplete="new-password"
        hint="At least 6 characters, with upper and lower case letters and a number."
        required
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm password"
        autoComplete="new-password"
        required
      />
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pendingLabel="Creating">
          <UserPlus aria-hidden="true" /> Create user
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
